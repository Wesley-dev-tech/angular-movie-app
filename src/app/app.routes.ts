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
  // One page component, two routes: `data.tab` is bound to MyListPage's `tab` input
  // (withComponentInputBinding), so the nav can link straight to each list.
  {
    path: 'favorieten',
    title: 'Filmkompas · Favorieten',
    data: { tab: 'favorites' },
    loadComponent: () => import('./my-list/my-list-page').then((m) => m.MyListPage),
  },
  {
    path: 'scores',
    title: 'Filmkompas · Scores',
    data: { tab: 'ratings' },
    loadComponent: () => import('./my-list/my-list-page').then((m) => m.MyListPage),
  },
  // Old link from before the nav was split.
  { path: 'mijn-lijst', redirectTo: 'favorieten' },
  { path: '**', redirectTo: '' },
];
