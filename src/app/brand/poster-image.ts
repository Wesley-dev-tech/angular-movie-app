import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/**
 * A poster that always fits its frame, on every page.
 *
 * OMDb covers are not all exactly 2:3 (La La Land is 380 × 562), so `object-fit: cover`
 * cut a strip off some of them. Here the cover is always shown in full (`contain`), and
 * the few pixels the frame has left over are filled with a blurred copy of the same cover,
 * so there is never an empty band either. Both images use the same URL: one download.
 *
 * The host fills its parent (the frame sets the size and the rounded corners).
 */
@Component({
  selector: 'app-poster-image',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <img class="fill" [src]="src()" alt="" aria-hidden="true" [attr.loading]="loading()" />
    <img
      class="cover"
      [src]="src()"
      [alt]="alt()"
      [attr.loading]="loading()"
      decoding="async"
      (error)="failed.emit()"
    />
  `,
  styles: `
    :host {
      position: relative;
      display: block;
      width: 100%;
      height: 100%;
      overflow: hidden;
    }
    img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
    }
    .fill {
      object-fit: cover;
      filter: blur(14px) brightness(0.6) saturate(1.2);
      scale: 1.15;
    }
    .cover {
      object-fit: contain;
    }
  `,
})
export class PosterImage {
  readonly src = input.required<string>();
  /** Empty when a text next to the poster already says what it is. */
  readonly alt = input('');
  readonly loading = input<'lazy' | 'eager'>('lazy');
  /** The cover could not be loaded (show a placeholder instead). */
  readonly failed = output<void>();
}
