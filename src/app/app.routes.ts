import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'Lumière · Search movies',
    loadComponent: () => import('./search/search-page').then((m) => m.SearchPage),
  },
  {
    path: 'title/:imdbId',
    title: 'Lumière · Details',
    loadComponent: () => import('./movie-detail/movie-detail-page').then((m) => m.MovieDetailPage),
  },
  { path: '**', redirectTo: '' },
];
