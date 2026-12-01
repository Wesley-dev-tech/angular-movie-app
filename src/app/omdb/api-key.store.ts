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
  /** True while the user is changing an existing key. */
  readonly editing = signal(false);
  readonly showSetup = computed(() => !this.hasKey() || this.editing());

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
    this.editing.set(false);
  }

  edit(): void {
    this.editing.set(true);
  }

  cancelEdit(): void {
    this.editing.set(false);
  }
}

function readStoredKey(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}
