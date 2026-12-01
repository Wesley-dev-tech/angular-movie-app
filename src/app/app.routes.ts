import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'Reelfinder · Search movies',
    loadComponent: () => import('./search/search-page').then((m) => m.SearchPage),
  },
  {
    path: 'title/:imdbId',
    title: 'Reelfinder · Details',
    loadComponent: () => import('./movie-detail/movie-detail-page').then((m) => m.MovieDetailPage),
  },
  { path: '**', redirectTo: '' },
];
