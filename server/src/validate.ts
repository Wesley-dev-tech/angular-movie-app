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
  if (typeof value !== 'string') throw badRequest(`"${name}" must be a single value.`);
  return value.trim();
}

export function searchTerm(value: unknown): string {
  const s = queryString(value, 'search');
  if (!s || s.length < 2) throw badRequest('"search" is required and needs at least 2 characters.');
  if (s.length > 100) throw badRequest('"search" may be at most 100 characters.');
  return s;
}

export function mediaType(value: unknown): MediaType | undefined {
  const s = queryString(value, 'type');
  if (s === undefined) return undefined;
  if (!(MEDIA_TYPES as readonly string[]).includes(s)) {
    throw badRequest(`"type" must be one of: ${MEDIA_TYPES.join(', ')}.`);
  }
  return s as MediaType;
}

export function year(value: unknown): string | undefined {
  const s = queryString(value, 'year');
  if (s === undefined) return undefined;
  if (!/^\d{4}$/.test(s)) throw badRequest('"year" must be a 4-digit year.');
  return s;
}

export function page(value: unknown, max = 100): number {
  const s = queryString(value, 'page');
  if (s === undefined) return 1;
  const n = Number(s);
  if (!Number.isInteger(n) || n < 1 || n > max) {
    throw badRequest(`"page" must be a whole number from 1 to ${max}.`);
  }
  return n;
}

export function optionalNote(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') throw badRequest('"note" must be a string.');
  if (value.length > 500) throw badRequest('"note" may be at most 500 characters.');
  return value.trim();
}

export function optionalBoolean(value: unknown, name: string): boolean | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'boolean') throw badRequest(`"${name}" must be true or false.`);
  return value;
}

export function object(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw badRequest('The request body must be a JSON object.');
  }
  return value as Record<string, unknown>;
}
