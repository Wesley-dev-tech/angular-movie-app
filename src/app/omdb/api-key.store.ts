import { Injectable, computed, effect, signal } from '@angular/core';

const STORAGE_KEY = 'omdb.apikey';

/**
 * Holds the OMDb API key in a signal and persists it to localStorage.
 * The key is never hard-coded in the source, so nothing sensitive ends up in git.
 */
@Injectable({ providedIn: 'root' })
export class ApiKeyStore {
  readonly key = signal(readStoredKey());
  readonly hasKey = computed(() => this.key().length > 0);

  constructor() {
    effect(() => {
      const key = this.key();
      try {
        if (key) localStorage.setItem(STORAGE_KEY, key);
        else localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Private mode / storage disabled: the key just lives for this session.
      }
    });
  }

  set(key: string): void {
    this.key.set(key.trim());
  }

  clear(): void {
    this.key.set('');
  }
}

function readStoredKey(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}
