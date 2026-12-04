import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { themeForSlug } from '../home/themes';

export const collectionThemeGuard: CanActivateFn = (route) => {
  if (themeForSlug(route.paramMap.get('theme') ?? '')) return true;
  return inject(Router).parseUrl('/animals');
};
