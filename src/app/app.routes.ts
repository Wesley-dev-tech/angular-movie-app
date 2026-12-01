import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'Filmkompas · Search movies',
    loadComponent: () => import('./search/search-page').then((m) => m.SearchPage),
  },
  {
    path: 'title/:imdbId',
    title: 'Filmkompas · Details',
    loadComponent: () => import('./movie-detail/movie-detail-page').then((m) => m.MovieDetailPage),
  },
  { path: '**', redirectTo: '' },
];
