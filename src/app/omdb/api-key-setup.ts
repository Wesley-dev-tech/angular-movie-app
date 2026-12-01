import { ChangeDetectionStrategy, Component, inject, linkedSignal, signal } from '@angular/core';
import { ApiKeyStore } from './api-key.store';
import { OmdbClient } from './omdb.client';
import { OmdbApiError } from './omdb.models';

/** First-run screen (and "change key" screen) that asks for an OMDb API key and verifies it. */
@Component({
  selector: 'app-api-key-setup',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="container setup">
      <div class="card">
        <h1>Connect to OMDb</h1>
        <p class="lead">
          Reelfinder talks straight to the
          <a href="https://www.omdbapi.com" target="_blank" rel="noopener">OMDb API</a>.
          You need a free API key (1,000 requests a day).
          <a href="https://www.omdbapi.com/apikey.aspx" target="_blank" rel="noopener">Request one here</a>;
          it arrives by e-mail.
        </p>

        <form (submit)="save($event)">
          <label for="apikey">Your API key</label>
          <div class="row">
            <input
              #keyInput
              id="apikey"
              class="field"
              autocomplete="off"
              spellcheck="false"
              placeholder="e.g. a1b2c3d4"
              [value]="draft()"
              (input)="draft.set(keyInput.value); error.set('')"
              [attr.aria-invalid]="!!error()"
              aria-describedby="apikey-hint"
            />
            <button class="btn btn-primary" type="submit" [disabled]="!draft().trim() || checking()">
              {{ checking() ? 'Checking…' : 'Save key' }}
            </button>
          </div>

          @if (error()) {
            <p class="error" role="alert">{{ error() }}</p>
          } @else {
            <p id="apikey-hint" class="hint">The key is stored only in this browser (localStorage).</p>
          }
        </form>

        @if (store.hasKey()) {
          <button type="button" class="btn cancel" (click)="store.cancelEdit()">Cancel</button>
        }
      </div>
    </section>
  `,
  styles: `
    .setup {
      display: grid;
      place-items: center;
      padding-block: 12vh;
    }
    .card {
      width: min(100%, 520px);
      padding: 2rem;
      border: 1px solid var(--border);
      border-radius: var(--radius);
      background: var(--bg-raised);
      box-shadow: var(--shadow);
    }
    h1 {
      margin: 0 0 0.5rem;
      font-size: 1.6rem;
      letter-spacing: -0.02em;
    }
    .lead {
      margin: 0 0 1.5rem;
      color: var(--text-muted);
    }
    .lead a {
      color: var(--accent);
    }
    label {
      display: block;
      margin-bottom: 0.4rem;
      font-weight: 600;
      font-size: 0.9rem;
    }
    .row {
      display: flex;
      gap: 0.5rem;
    }
    .hint,
    .error {
      margin: 0.5rem 0 0;
      font-size: 0.85rem;
      color: var(--text-dim);
    }
    .error {
      color: var(--danger);
    }
    .cancel {
      margin-top: 1.25rem;
    }
  `,
})
export class ApiKeySetup {
  protected readonly store = inject(ApiKeyStore);
  private readonly client = inject(OmdbClient);

  /** Starts as the current key, so "change key" shows what is saved now. */
  protected readonly draft = linkedSignal(() => this.store.key());
  protected readonly checking = signal(false);
  protected readonly error = signal('');

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const key = this.draft().trim();
    if (!key) return;

    this.checking.set(true);
    this.error.set('');
    try {
      await this.client.verifyKey(key);
      this.store.set(key);
    } catch (e) {
      this.error.set(
        e instanceof OmdbApiError && e.kind === 'invalid-key'
          ? 'OMDb does not accept this key. Check it, or activate it via the link in the e-mail.'
          : e instanceof OmdbApiError
            ? e.message
            : 'Could not reach OMDb. Check your connection.',
      );
    } finally {
      this.checking.set(false);
    }
  }
}
