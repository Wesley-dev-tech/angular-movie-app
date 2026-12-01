import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Collection } from './collections';
import { ScrollRow } from './scroll-row';
import { ShowcaseTile } from './showcase-tile';

/** A curated collection shown as a scrollable row of poster tiles. */
@Component({
  selector: 'app-showcase-row',
  imports: [ScrollRow, ShowcaseTile],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let c = collection();
    <app-scroll-row
      [emoji]="c.emoji"
      [flags]="c.flags"
      [tint]="c.tint"
      [heading]="c.title"
      [subtitle]="c.subtitle"
    >
      @for (id of c.ids; track id; let i = $index) {
        <app-showcase-tile [imdbId]="id" [index]="i" />
      }
    </app-scroll-row>
  `,
})
export class ShowcaseRow {
  readonly collection = input.required<Collection>();
}
