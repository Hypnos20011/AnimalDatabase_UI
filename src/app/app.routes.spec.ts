import { AdminUnlock } from './admin/admin-unlock';
import { Review } from './admin/review/review';
import { HabitatReview } from './admin/habitat-review/habitat-review';
import { RangeAreas } from './admin/range-areas/range-areas';
import { adminGuard, adminOnlyGuard, adminPageGuard, keyHolderGuard } from './admin/admin.guard';
import { AnimalDetail } from './animal-detail/animal-detail';
import { AnimalEvolutionPage } from './animal-evolution/animal-evolution';
import { AnimalForm } from './animal-form/animal-form';
import { Home } from './home/home';
import { BrowsePage } from './browse/browse-page';
import { Stats } from './animal-stats/stats';
import { Compare } from './compare/compare';
import { Quiz } from './quiz/quiz';
import { CollectionPage } from './collections/collection-page';
import { collectionThemeGuard } from './collections/collection.guard';
import { routes } from './app.routes';

describe('routes', () => {
  const route = (path: string) => routes.find((entry) => entry.path === path)!;

  it('shows Home first and keeps the existing paths, titles, and guards', () => {
    expect(routes.map((entry) => entry.path)).toEqual([
      '',
      'kinds',
      'habitats',
      'admin',
      'admin/review',
      'admin/habitat-review',
      'admin/range-areas',
      'collections/:theme',
      'animals',
      'animals/new',
      'animals/:id/edit',
      'animals/:id/evolution',
      'animals/:id',
      'stats',
      'compare',
      'quiz',
      '**',
    ]);
    expect(route('').component).toBe(Home);
    expect(route('').title).toBe('Unusual Animals');
    expect(route('kinds').loadComponent).toBeDefined();
    expect(route('kinds').title).toBe('Kinds · Unusual Animals');
    expect(route('kinds').data).toEqual({ browse: 'kinds' });
    expect(route('habitats').loadComponent).toBeDefined();
    expect(route('habitats').title).toBe('Habitats · Unusual Animals');
    expect(route('habitats').data).toEqual({ browse: 'habitats' });
    expect(route('animals').loadComponent).toBeDefined();
    expect(route('animals').pathMatch).toBe('full');
    expect(route('animals').title).toBe('Animals · Unusual Animals');
    expect(route('collections/:theme').canActivate).toEqual([collectionThemeGuard]);
    expect(route('collections/:theme').title).toBe('Collection · Unusual Animals');
    expect(route('admin').title).toBe('Admin · Unusual Animals');
    expect(route('admin').canActivate).toEqual([adminPageGuard]);
    expect(route('admin').data).toEqual({ keyHolderOnly: true });
    expect(route('admin/review').canActivate).toEqual([adminOnlyGuard]);
    expect(route('admin/review').title).toBe('Review · Unusual Animals');
    expect(route('admin/review').data).toEqual({ keyHolderOnly: true });
    expect(route('admin/habitat-review').canActivate).toEqual([adminOnlyGuard]);
    expect(route('admin/habitat-review').title).toBe('Habitat review · Unusual Animals');
    expect(route('admin/habitat-review').data).toEqual({ keyHolderOnly: true });
    expect(route('admin/range-areas').canActivate).toEqual([adminOnlyGuard]);
    expect(route('admin/range-areas').title).toBe('Range areas · Unusual Animals');
    expect(route('admin/range-areas').data).toEqual({ keyHolderOnly: true });
    expect(route('animals/new').canActivate).toEqual([adminGuard]);
    expect(route('animals/new').title).toBe('New animal · Unusual Animals');
    expect(route('animals/new').data).toEqual({ keyHolderOnly: true });
    expect(route('animals/:id/edit').canActivate).toEqual([adminGuard]);
    expect(route('animals/:id/edit').title).toBe('Edit animal · Unusual Animals');
    expect(route('animals/:id/edit').data).toEqual({ keyHolderOnly: true });
    expect(route('animals/:id/evolution').canActivate).toEqual([adminOnlyGuard]);
    expect(route('animals/:id/evolution').title).toBe('Evolution · Unusual Animals');
    expect(route('animals/:id/evolution').data).toEqual({ keyHolderOnly: true });
    expect(route('animals/:id').title).toBe('Unusual Animals');
    expect(route('animals/:id').data).toBeUndefined();
    expect(route('stats').title).toBe('Stats - Unusual Animals');
    expect(route('stats').canActivate).toEqual([keyHolderGuard]);
    expect(route('stats').data).toEqual({ keyHolderOnly: true });
    expect(route('compare').title).toBe('Compare · Unusual Animals');
    expect(route('quiz').title).toBe('Quiz · Unusual Animals');
    expect(route('quiz').data).toBeUndefined();
    expect(route('**').redirectTo).toBe('');
  });

  it('loads each secondary page on demand', async () => {
    await expect(route('kinds').loadComponent!()).resolves.toBe(BrowsePage);
    await expect(route('habitats').loadComponent!()).resolves.toBe(BrowsePage);
    await expect(route('admin').loadComponent!()).resolves.toBe(AdminUnlock);
    await expect(route('admin/review').loadComponent!()).resolves.toBe(Review);
    await expect(route('admin/habitat-review').loadComponent!()).resolves.toBe(HabitatReview);
    await expect(route('admin/range-areas').loadComponent!()).resolves.toBe(RangeAreas);
    await expect(route('collections/:theme').loadComponent!()).resolves.toBe(CollectionPage);
    await expect(route('animals').loadComponent!()).resolves.toBe(
      (await import('./animals-list/animals-list')).AnimalsList,
    );
    await expect(route('animals/new').loadComponent!()).resolves.toBe(AnimalForm);
    await expect(route('animals/:id/edit').loadComponent!()).resolves.toBe(AnimalForm);
    await expect(route('animals/:id/evolution').loadComponent!()).resolves.toBe(
      AnimalEvolutionPage,
    );
    await expect(route('animals/:id').loadComponent!()).resolves.toBe(AnimalDetail);
    await expect(route('stats').loadComponent!()).resolves.toBe(Stats);
    await expect(route('compare').loadComponent!()).resolves.toBe(Compare);
    await expect(route('quiz').loadComponent!()).resolves.toBe(Quiz);
  });
});
