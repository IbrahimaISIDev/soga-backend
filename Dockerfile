# Node 22 LTS : Node 20 n'est plus maintenu (fin de vie en avril 2026).
ARG NODE_IMAGE=node:22-alpine

# ---- 1. Build : compilation TypeScript et génération du client Prisma ----
FROM ${NODE_IMAGE} AS build
RUN apk add --no-cache openssl
WORKDIR /app
COPY package.json package-lock.json ./
# npm ci : installation exacte du lockfile, échoue s'il est désynchronisé.
RUN npm ci
COPY tsconfig.json ./
COPY prisma ./prisma
COPY src ./src
RUN npx prisma generate && npm run build

# ---- 2. Dépendances de production uniquement ----
FROM ${NODE_IMAGE} AS deps
RUN apk add --no-cache openssl
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# ---- 3. Image finale ----
FROM ${NODE_IMAGE}
# tini : PID 1 minimal qui relaie SIGTERM à Node (arrêt propre du conteneur)
# et récupère les processus zombies.
RUN apk add --no-cache openssl tini
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000

# Code et dépendances appartiennent à root et restent en lecture seule pour
# l'utilisateur qui exécute l'API : une faille dans l'app ne peut pas les modifier.
COPY --from=deps /app/node_modules ./node_modules
# Client Prisma généré à l'étape de build (moteur compilé pour Alpine).
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/dist ./dist
COPY package.json ./
COPY prisma ./prisma
COPY scripts ./scripts

# Seul le dossier des fichiers uploadés est accessible en écriture.
RUN mkdir -p uploads && chown node:node uploads

# Utilisateur non privilégié fourni par l'image Node (uid 1000).
USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/api/health" > /dev/null || exit 1

ENTRYPOINT ["/sbin/tini", "--"]
# Applique les migrations en attente avant de démarrer : une image ne peut
# plus tourner sur un schéma de base en retard. Si une migration échoue, le
# conteneur s'arrête au lieu de servir une API incohérente.
CMD ["sh", "-c", "./node_modules/.bin/prisma migrate deploy && exec node dist/server.js"]
