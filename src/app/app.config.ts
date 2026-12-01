import { ApplicationConfig, isDevMode, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideServiceWorker } from '@angular/service-worker';
import { ApiUserData, BrowserUserData, UserData } from './api/user-data';

/**
 * Set to true by the Vercel build (angular.json, configuration "vercel"): online, favorites
 * and ratings live in each visitor's browser. Everywhere else they go to the REST API.
 */
declare const USER_DATA_IN_BROWSER: boolean;
const userDataInBrowser = typeof USER_DATA_IN_BROWSER !== 'undefined' && USER_DATA_IN_BROWSER;
import {
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
  withViewTransitions,
} from '@angular/router';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    { provide: UserData, useClass: userDataInBrowser ? BrowserUserData : ApiUserData },
    provideRouter(
      routes,
      withComponentInputBinding(), // route params -> input() signals
      withViewTransitions(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }),
    ),
    // PWA: offline start and fast reloads; only in production builds (ng serve stays plain).
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
