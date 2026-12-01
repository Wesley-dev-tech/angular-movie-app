import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { Favorite, MovieSummary } from './types.ts';

export interface FavoriteRepository {
  list(): Promise<Favorite[]>;
  get(imdbId: string): Promise<Favorite | undefined>;
  /** Returns undefined when the favorite already exists. */
  add(movie: MovieSummary, note?: string): Promise<Favorite | undefined>;
  update(
    imdbId: string,
    patch: { note?: string; watched?: boolean },
  ): Promise<Favorite | undefined>;
  remove(imdbId: string): Promise<boolean>;
}

/** Keeps favorites in memory; stores them in a file when a path is given. */
export class JsonFileFavorites implements FavoriteRepository {
  private readonly file: string | undefined;
  private items: Map<string, Favorite> | undefined;
  private writing: Promise<void> = Promise.resolve();

  constructor(file?: string) {
    this.file = file;
  }

  async list(): Promise<Favorite[]> {
    const items = await this.load();
    return [...items.values()].sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  }

  async get(imdbId: string): Promise<Favorite | undefined> {
    return (await this.load()).get(imdbId);
  }

  async add(movie: MovieSummary, note = ''): Promise<Favorite | undefined> {
    const items = await this.load();
    if (items.has(movie.imdbId)) return undefined;
    const now = new Date().toISOString();
    const favorite: Favorite = { ...movie, note, watched: false, addedAt: now, updatedAt: now };
    items.set(movie.imdbId, favorite);
    await this.save();
    return favorite;
  }

  async update(
    imdbId: string,
    patch: { note?: string; watched?: boolean },
  ): Promise<Favorite | undefined> {
    const items = await this.load();
    const current = items.get(imdbId);
    if (!current) return undefined;
    const next: Favorite = {
      ...current,
      ...(patch.note !== undefined && { note: patch.note }),
      ...(patch.watched !== undefined && { watched: patch.watched }),
      updatedAt: new Date().toISOString(),
    };
    items.set(imdbId, next);
    await this.save();
    return next;
  }

  async remove(imdbId: string): Promise<boolean> {
    const items = await this.load();
    const existed = items.delete(imdbId);
    if (existed) await this.save();
    return existed;
  }

  private async load(): Promise<Map<string, Favorite>> {
    if (this.items) return this.items;
    let list: Favorite[] = [];
    if (this.file) {
      try {
        list = JSON.parse(await readFile(this.file, 'utf8')) as Favorite[];
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
      }
    }
    this.items ??= new Map(list.map((f) => [f.imdbId, f]));
    return this.items;
  }

  /** Writes run one after another; write-to-temp-then-rename never leaves a half-written file. */
  private save(): Promise<void> {
    const file = this.file;
    if (!file || !this.items) return Promise.resolve();
    const json = JSON.stringify([...this.items.values()], null, 2);
    // catch(): one failed write must not block every later write.
    this.writing = this.writing
      .catch(() => undefined)
      .then(async () => {
        await mkdir(dirname(file), { recursive: true });
        const tmp = `${file}.tmp`;
        await writeFile(tmp, json, 'utf8');
        await rename(tmp, file);
      });
    return this.writing;
  }
}
