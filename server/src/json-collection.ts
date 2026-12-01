import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

/**
 * A small key/value collection kept in memory and saved as a JSON array in a file
 * (or only in memory when no file is given, e.g. in tests).
 *
 * Writes are queued one after another and go to a temp file first, then renamed,
 * so a crash never leaves a half-written file.
 */
export class JsonCollection<T> {
  private readonly file: string | undefined;
  private readonly keyOf: (item: T) => string;
  private items: Map<string, T> | undefined;
  private writing: Promise<void> = Promise.resolve();

  constructor(keyOf: (item: T) => string, file?: string) {
    this.keyOf = keyOf;
    this.file = file;
  }

  async values(): Promise<T[]> {
    return [...(await this.load()).values()];
  }

  async get(key: string): Promise<T | undefined> {
    return (await this.load()).get(key);
  }

  async set(item: T): Promise<T> {
    (await this.load()).set(this.keyOf(item), item);
    await this.save();
    return item;
  }

  async delete(key: string): Promise<boolean> {
    const existed = (await this.load()).delete(key);
    if (existed) await this.save();
    return existed;
  }

  private async load(): Promise<Map<string, T>> {
    if (this.items) return this.items;
    let list: T[] = [];
    if (this.file) {
      try {
        list = JSON.parse(await readFile(this.file, 'utf8')) as T[];
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
      }
    }
    this.items ??= new Map(list.map((item) => [this.keyOf(item), item]));
    return this.items;
  }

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
