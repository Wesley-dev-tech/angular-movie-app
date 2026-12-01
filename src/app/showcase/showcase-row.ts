import { ChangeDetectionStrategy, Component, ElementRef, input, viewChild } from '@angular/core';
import { Collection } from './collections';
import { ShowcaseTile } from './showcase-tile';

/** A titled, horizontally scrolling row of posters with arrow buttons. */
@Component({
  selector: 'app-showcase-row',
  imports: [ShowcaseTile],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let c = collection();
    <section [attr.aria-labelledby]="'row-' + c.id">
      <header>
        <div>
          <h2 [id]="'row-' + c.id">
            <span aria-hidden="true">{{ c.icon }}</span> {{ c.title }}
          </h2>
          <p>{{ c.subtitle }}</p>
        </div>
        <div class="arrows">
          <button type="button" class="arrow" (click)="scroll(-1)" aria-label="Scroll left">
            ‹
          </button>
          <button type="button" class="arrow" (click)="scroll(1)" aria-label="Scroll right">
            ›
          </button>
        </div>
      </header>

      <ul #track class="track">
        @for (id of c.ids; track id; let i = $index) {
          <li><app-showcase-tile [imdbId]="id" [index]="i" /></li>
        }
      </ul>
    </section>
  `,
  styles: `
    :host {
      display: block;
    }
    header {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 1rem;
      margin-bottom: 1rem;
    }
    h2 {
      margin: 0;
      font-size: 1.35rem;
      font-weight: 700;
      letter-spacing: -0.02em;
    }
    p {
      margin: 0.1rem 0 0;
      color: var(--text-muted);
      font-size: 0.92rem;
    }
    .arrows {
      display: flex;
      gap: 0.4rem;
    }
    .arrow {
      display: grid;
      place-items: center;
      width: 38px;
      height: 38px;
      border: 1px solid var(--border);
      border-radius: 50%;
      background: var(--bg-raised);
      font-size: 1.4rem;
      line-height: 1;
      cursor: pointer;
      transition:
        background 0.2s,
        border-color 0.2s;
    }
    .arrow:hover {
      background: var(--bg-hover);
      border-color: var(--border-strong);
    }
    .track {
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: clamp(150px, 17vw, 200px);
      gap: 1.1rem;
      margin: 0 -1.25rem;
      padding: 0.75rem 1.25rem 1.5rem;
      list-style: none;
      overflow-x: auto;
      scroll-snap-type: x mandatory;
      scroll-padding-inline: 1.25rem;
      scrollbar-width: none;
      mask-image: linear-gradient(
        to right,
        transparent,
        #000 1.25rem,
        #000 calc(100% - 3rem),
        transparent
      );
    }
    .track::-webkit-scrollbar {
      display: none;
    }
    .track li {
      scroll-snap-align: start;
    }
  `,
})
export class ShowcaseRow {
  readonly collection = input.required<Collection>();

  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');

  protected scroll(direction: 1 | -1): void {
    const el = this.track().nativeElement;
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: 'smooth' });
  }
}
