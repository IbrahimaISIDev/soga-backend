import { Request } from 'express';

/**
 * Filtre `where` des listes : un visiteur anonyme ne voit que le contenu
 * publié, quel que soit le paramètre `?published` qu'il envoie ; un
 * utilisateur connecté voit tout et peut filtrer avec `?published=true|false`.
 * À utiliser derrière `optionalAuth`, qui renseigne `req.user`.
 */
export function publishedFilter(req: Request): { published?: boolean } {
  if (!req.user) return { published: true };
  const { published } = req.query;
  return published === undefined ? {} : { published: published === 'true' };
}

/** Pour les routes de détail : un brouillon est introuvable (404) pour un anonyme. */
export function isVisible(req: Request, item: { published: boolean }): boolean {
  return item.published || Boolean(req.user);
}
