import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'Filmkompas · Zoeken',
    loadComponent: () => import('./search/search-page').then((m) => m.SearchPage),
  },
  {
    path: 'title/:imdbId',
    title: 'Filmkompas · Details',
    loadComponent: () => import('./movie-detail/movie-detail-page').then((m) => m.MovieDetailPage),
  },
  {
    path: 'mijn-lijst',
    title: 'Filmkompas · Mijn lijst',
    loadComponent: () => import('./my-list/my-list-page').then((m) => m.MyListPage),
  },
  { path: '**', redirectTo: '' },
];
