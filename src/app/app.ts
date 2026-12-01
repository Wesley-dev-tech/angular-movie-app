import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { ApiKeyStore } from './omdb/api-key.store';
import { ApiKeySetup } from './omdb/api-key-setup';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, ApiKeySetup],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly apiKey = inject(ApiKeyStore);
}
