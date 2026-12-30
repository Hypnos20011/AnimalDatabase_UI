import { Routes } from '@angular/router';
import { Home } from './home/home';
import { adminGuard, adminOnlyGuard, adminPageGuard, keyHolderGuard } from './admin/admin.guard';
import { collectionThemeGuard } from './collections/collection.guard';

export const routes: Routes = [
  { path: '', component: Home, title: 'Unusual Animals' },
  {
    path: 'kinds',
    loadComponent: () => import('./browse/browse-page').then((m) => m.BrowsePage),
    title: 'Kinds · Unusual Animals',
    data: { browse: 'kinds' },
  },
  {
    path: 'habitats',
    loadComponent: () => import('./browse/browse-page').then((m) => m.BrowsePage),
    title: 'Habitats · Unusual Animals',
    data: { browse: 'habitats' },
  },
  {
    path: 'admin',
    loadComponent: () => import('./admin/admin-unlock').then((m) => m.AdminUnlock),
    canActivate: [adminPageGuard],
    title: 'Admin · Unusual Animals',
    data: { keyHolderOnly: true },
  },
  {
    path: 'admin/review',
    loadComponent: () => import('./admin/review/review').then((m) => m.Review),
    canActivate: [adminOnlyGuard],
    title: 'Review · Unusual Animals',
    data: { keyHolderOnly: true },
  },
  {
    path: 'admin/habitat-review',
    loadComponent: () =>
      import('./admin/habitat-review/habitat-review').then((m) => m.HabitatReview),
    canActivate: [adminOnlyGuard],
    title: 'Habitat review · Unusual Animals',
    data: { keyHolderOnly: true },
  },
  {
    path: 'admin/range-areas',
    loadComponent: () => import('./admin/range-areas/range-areas').then((m) => m.RangeAreas),
    canActivate: [adminOnlyGuard],
    title: 'Range areas · Unusual Animals',
    data: { keyHolderOnly: true },
  },
  {
    path: 'collections/:theme',
    loadComponent: () => import('./collections/collection-page').then((m) => m.CollectionPage),
    canActivate: [collectionThemeGuard],
    title: 'Collection · Unusual Animals',
  },
  {
    path: 'animals',
    loadComponent: () => import('./animals-list/animals-list').then((m) => m.AnimalsList),
    pathMatch: 'full',
    title: 'Animals · Unusual Animals',
  },
  {
    path: 'animals/new',
    loadComponent: () => import('./animal-form/animal-form').then((m) => m.AnimalForm),
    canActivate: [adminGuard],
    title: 'New animal · Unusual Animals',
    data: { keyHolderOnly: true },
  },
  {
    path: 'animals/:id/edit',
    loadComponent: () => import('./animal-form/animal-form').then((m) => m.AnimalForm),
    canActivate: [adminGuard],
    title: 'Edit animal · Unusual Animals',
    data: { keyHolderOnly: true },
  },
  {
    path: 'animals/:id/evolution',
    loadComponent: () =>
      import('./animal-evolution/animal-evolution').then((m) => m.AnimalEvolutionPage),
    canActivate: [adminOnlyGuard],
    title: 'Evolution · Unusual Animals',
    data: { keyHolderOnly: true },
  },
  {
    path: 'animals/:id',
    loadComponent: () => import('./animal-detail/animal-detail').then((m) => m.AnimalDetail),
    title: 'Unusual Animals',
  },
  {
    path: 'stats',
    loadComponent: () => import('./animal-stats/stats').then((m) => m.Stats),
    canActivate: [keyHolderGuard],
    title: 'Stats - Unusual Animals',
    data: { keyHolderOnly: true },
  },
  {
    path: 'compare',
    loadComponent: () => import('./compare/compare').then((m) => m.Compare),
    title: 'Compare · Unusual Animals',
  },
  {
    path: 'quiz',
    loadComponent: () => import('./quiz/quiz').then((m) => m.Quiz),
    title: 'Quiz · Unusual Animals',
  },
  { path: '**', redirectTo: '' },
];
