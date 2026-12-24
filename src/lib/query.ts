import { Request } from 'express';

export const DEFAULT_LIMIT = 50;
/** Plafond par requête : le site public demande au plus 100 éléments. */
export const MAX_LIMIT = 100;

type Parsed<T> = ({ ok: true } & T) | { ok: false; error: string };

/**
 * Lit un paramètre entier de la query string. `undefined` si absent ;
 * `null` si présent mais invalide (non numérique, décimal, répété
 * `?x=1&x=2`, ou hors des entiers sûrs).
 */
function readInt(req: Request, key: string): number | undefined | null {
  const raw = req.query[key];
  if (raw === undefined) return undefined;
  if (typeof raw !== 'string' || !/^-?\d+$/.test(raw.trim())) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) ? n : null;
}

/**
 * `limit` : entier ≥ 1, ramené à MAX_LIMIT s'il le dépasse (DEFAULT_LIMIT si absent).
 * `offset` : entier ≥ 0 (0 si absent).
 * Une valeur invalide donne une erreur à renvoyer en 400, plutôt qu'un
 * NaN transmis à Prisma qui finissait en 500.
 */
export function parsePagination(req: Request): Parsed<{ limit: number; offset: number }> {
  const limit = readInt(req, 'limit');
  const offset = readInt(req, 'offset');

  if (limit === null || (limit !== undefined && limit < 1)) {
    return { ok: false, error: `Invalid limit: expected an integer between 1 and ${MAX_LIMIT}` };
  }
  if (offset === null || (offset !== undefined && offset < 0)) {
    return { ok: false, error: 'Invalid offset: expected an integer ≥ 0' };
  }

  return {
    ok: true,
    limit: Math.min(limit ?? DEFAULT_LIMIT, MAX_LIMIT),
    offset: offset ?? 0,
  };
}

/** `year` optionnel, sur 4 chiffres (1900–2100). */
export function parseYear(req: Request): Parsed<{ year?: number }> {
  const year = readInt(req, 'year');
  if (year === undefined) return { ok: true };
  if (year === null || year < 1900 || year > 2100) {
    return { ok: false, error: 'Invalid year: expected a 4-digit year' };
  }
  return { ok: true, year };
}
