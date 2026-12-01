import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

// The OMDb key now lives only on the server. Remove the copy older versions kept in the browser.
try {
  localStorage.removeItem('omdb.apikey');
} catch {
  // storage unavailable: nothing to clean up
}

bootstrapApplication(App, appConfig).catch((err) => console.error(err));
