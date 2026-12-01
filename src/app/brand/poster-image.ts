import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

/** Posters whose shape is this close to the frame fill it: the trim is invisible. */
const FILL_TOLERANCE = 0.03;

/**
 * A poster that always fits its frame, on every page, without lines or empty bands.
 *
 * Most OMDb covers are (almost) the frame's shape: they fill the frame, trimming at most
 * ~1.5% on one side, which nobody sees. A cover that is clearly another shape is shown in
 * full instead (contain), and the space around it is filled with a blurred copy of the same
 * image, so there is never an empty band. Both images use one URL: a single download.
 *
 * The host fills its parent (the frame sets the size and the rounded corners).
 */
@Component({
  selector: 'app-poster-image',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.contain]': 'contain()' },
  template: `
    @if (contain()) {
      <img class="fill" [src]="src()" alt="" aria-hidden="true" [attr.loading]="loading()" />
    }
    <img
      class="cover"
      [src]="src()"
      [alt]="alt()"
      [attr.loading]="loading()"
      decoding="async"
      (load)="measure($event)"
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
    .cover {
      object-fit: cover;
    }
    :host(.contain) .cover {
      object-fit: contain;
    }
    .fill {
      object-fit: cover;
      filter: blur(14px) brightness(0.6) saturate(1.2);
      scale: 1.15;
    }
  `,
})
export class PosterImage {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly src = input.required<string>();
  /** Empty when a text next to the poster already says what it is. */
  readonly alt = input('');
  readonly loading = input<'lazy' | 'eager'>('lazy');
  /** The cover could not be loaded (show a placeholder instead). */
  readonly failed = output<void>();

  /** True when the cover's shape differs too much from the frame to fill it. */
  protected readonly contain = signal(false);

  protected measure(event: Event): void {
    const img = event.target as HTMLImageElement;
    const box = this.host.nativeElement.getBoundingClientRect();
    if (!img.naturalWidth || !img.naturalHeight || !box.width || !box.height) return;
    const image = img.naturalWidth / img.naturalHeight;
    const frame = box.width / box.height;
    this.contain.set(Math.abs(image - frame) / frame > FILL_TOLERANCE);
  }
}
