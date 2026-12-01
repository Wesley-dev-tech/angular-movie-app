import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  viewChild,
} from '@angular/core';
import { ApiKeyStore } from '../omdb/api-key.store';
import { MediaType } from '../omdb/omdb.models';
import { MovieCard } from './movie-card';
import { SearchStore } from './search.store';

interface TypeOption {
  value: MediaType;
  label: string;
}

@Component({
  selector: 'app-search-page',
  imports: [MovieCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './search-page.html',
  styleUrl: './search-page.css',
  host: {
    '(document:keydown)': 'onGlobalKey($event)',
  },
})
export class SearchPage {
  protected readonly store = inject(SearchStore);
  protected readonly apiKey = inject(ApiKeyStore);

  private readonly searchInput = viewChild.required<ElementRef<HTMLInputElement>>('searchInput');

  protected readonly typeOptions: TypeOption[] = [
    { value: '', label: 'All' },
    { value: 'movie', label: 'Movies' },
    { value: 'series', label: 'Series' },
    { value: 'episode', label: 'Episodes' },
  ];

  protected readonly suggestions = ['Inception', 'The Matrix', 'Interstellar', 'Breaking Bad', 'Amélie', 'Spirited Away'];

  /** Skeleton cards only on the very first load, when there is nothing to show yet. */
  protected readonly showSkeletons = computed(() => this.store.loading() && !this.store.visible());
  protected readonly skeletons = Array.from({ length: 10 }, (_, i) => i);

  protected readonly isIdle = computed(
    () => !this.store.query().trim() && !this.store.visible() && !this.store.error(),
  );

  protected setQuery(value: string): void {
    this.store.query.set(value);
  }

  /** Digits only. Writes back to the element, because the signal may not change (e.g. typing "a"). */
  protected setYear(el: HTMLInputElement): void {
    const digits = el.value.replace(/\D/g, '').slice(0, 4);
    el.value = digits;
    this.store.year.set(digits);
  }

  protected useSuggestion(title: string): void {
    this.store.query.set(title);
    this.searchInput().nativeElement.focus();
  }

  protected clear(): void {
    this.store.query.set('');
    this.searchInput().nativeElement.focus();
  }

  protected goToPage(page: number): void {
    this.store.goToPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /** Press "/" anywhere to jump to the search box. */
  protected onGlobalKey(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    const typing = target?.closest('input, textarea, select, [contenteditable="true"]');
    if (event.key === '/' && !typing) {
      event.preventDefault();
      this.searchInput().nativeElement.focus();
    }
  }
}
