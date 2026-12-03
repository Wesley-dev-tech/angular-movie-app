import { badRequest } from './errors.ts';
import { MEDIA_TYPES, type MediaType } from './types.ts';

export const IMDB_ID = /^tt\d{7,10}$/;

export function imdbId(value: unknown): string {
  if (typeof value !== 'string' || !IMDB_ID.test(value)) {
    throw badRequest('imdbId must look like "tt0133093".');
  }
  return value;
}

/** Reads one optional string from a query string (rejects ?a=1&a=2 arrays). */
export function queryString(value: unknown, name: string): string | undefined {
  if (value === undefined || value === '') return undefined;
  if (typeof value !== 'string') throw badRequest(`"${name}" mag maar één waarde hebben.`);
  return value.trim();
}

export function searchTerm(value: unknown): string {
  const s = queryString(value, 'search');
  if (!s || s.length < 2)
    throw badRequest('"search" is verplicht en heeft minstens 2 tekens nodig.');
  if (s.length > 100) throw badRequest('"search" mag maximaal 100 tekens lang zijn.');
  return s;
}

/** Like searchTerm, but it may be left out (browsing by type or year has no title). */
export function optionalSearchTerm(value: unknown): string | undefined {
  return queryString(value, 'search') === undefined ? undefined : searchTerm(value);
}

/** A switch in the query string: on with "1", off with "0" or when it is left out. */
export function flag(value: unknown, name: string): boolean {
  const s = queryString(value, name);
  if (s === undefined || s === '0') return false;
  if (s === '1') return true;
  throw badRequest(`"${name}" moet 1 of 0 zijn.`);
}

export function mediaType(value: unknown): MediaType | undefined {
  const s = queryString(value, 'type');
  if (s === undefined) return undefined;
  if (!(MEDIA_TYPES as readonly string[]).includes(s)) {
    throw badRequest(`"type" moet een van deze zijn: ${MEDIA_TYPES.join(', ')}.`);
  }
  return s as MediaType;
}

export function year(value: unknown): string | undefined {
  const s = queryString(value, 'year');
  if (s === undefined) return undefined;
  if (!/^\d{4}$/.test(s)) throw badRequest('"year" moet een jaartal van 4 cijfers zijn.');
  return s;
}

export function page(value: unknown, max = 100): number {
  const s = queryString(value, 'page');
  if (s === undefined) return 1;
  const n = Number(s);
  if (!Number.isInteger(n) || n < 1 || n > max) {
    throw badRequest(`"page" moet een geheel getal van 1 tot ${max} zijn.`);
  }
  return n;
}

export function optionalNote(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') throw badRequest('"note" moet tekst zijn.');
  if (value.length > 500) throw badRequest('"note" mag maximaal 500 tekens lang zijn.');
  return value.trim();
}

export function optionalBoolean(value: unknown, name: string): boolean | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'boolean') throw badRequest(`"${name}" moet true of false zijn.`);
  return value;
}

export function object(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw badRequest('De body van het verzoek moet een JSON-object zijn.');
  }
  return value as Record<string, unknown>;
}

/** A star rating: a whole number from 1 to 5. */
export function stars(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 5) {
    throw badRequest('"stars" moet een geheel getal van 1 tot 5 zijn.');
  }
  return value;
}
