// Charge .env ici plutôt que dans server.ts : les `import` sont évalués
// avant le corps de server.ts, donc avant son ancien `dotenv.config()`.
// Tout module qui importe ce fichier voit ainsi un process.env complet.
import 'dotenv/config';

const MIN_SECRET_LENGTH = 32;

/** Valeurs d'exemple publiées dans le dépôt : connues de tous, donc inutilisables. */
const KNOWN_PLACEHOLDERS = new Set([
  'secret',
  'your-super-secret-jwt-key-min-32-chars',
  'your-super-secret-jwt-key-min-32-chars-change-in-production',
  'change-me-min-32-chars-random-secret',
]);

function loadJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  const fix = 'Générez-en un avec `openssl rand -hex 32` et placez-le dans JWT_SECRET.';

  if (!secret) {
    throw new Error(`JWT_SECRET est absent : impossible de signer les sessions de façon sûre. ${fix}`);
  }
  if (KNOWN_PLACEHOLDERS.has(secret)) {
    throw new Error(`JWT_SECRET contient une valeur d'exemple publique de la documentation. ${fix}`);
  }
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`JWT_SECRET est trop court (${secret.length} caractères, minimum ${MIN_SECRET_LENGTH}). ${fix}`);
  }
  return secret;
}

export const JWT_SECRET = loadJwtSecret();
export const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';
/** Algorithme imposé à la vérification, pour qu'un jeton ne puisse pas en choisir un autre. */
export const JWT_ALGORITHM = 'HS256' as const;
