import { signal } from '@angular/core';
import { FormOptionsService, type FormOptions } from '../shared/form-options.service';
import { AdminKeyService } from '../admin/admin-key.service';
import { of } from 'rxjs';

export const FORM_OPTIONS_FIXTURE: FormOptions = {
  licenses: [
    { id: 'cc0', name: 'CC0', url: 'https://creativecommons.org/publicdomain/zero/1.0/' },
    { id: 'public-domain', name: 'Public domain', url: null },
    { id: 'cc-by-2.0', name: 'CC BY 2.0', url: 'https://creativecommons.org/licenses/by/2.0/' },
    { id: 'cc-by-2.5', name: 'CC BY 2.5', url: 'https://creativecommons.org/licenses/by/2.5/' },
    { id: 'cc-by-3.0', name: 'CC BY 3.0', url: 'https://creativecommons.org/licenses/by/3.0/' },
    { id: 'cc-by-4.0', name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
    {
      id: 'cc-by-sa-2.0',
      name: 'CC BY-SA 2.0',
      url: 'https://creativecommons.org/licenses/by-sa/2.0/',
    },
    {
      id: 'cc-by-sa-2.5',
      name: 'CC BY-SA 2.5',
      url: 'https://creativecommons.org/licenses/by-sa/2.5/',
    },
    {
      id: 'cc-by-sa-4.0',
      name: 'CC BY-SA 4.0',
      url: 'https://creativecommons.org/licenses/by-sa/4.0/',
    },
    {
      id: 'cc-by-sa-3.0',
      name: 'CC BY-SA 3.0',
      url: 'https://creativecommons.org/licenses/by-sa/3.0/',
    },
  ],
  rangeAreas: [
    { id: 'worldwide', name: 'Worldwide', kind: 'worldwide' },
    { id: 'africa', name: 'Africa', kind: 'continent' },
    { id: 'antarctica', name: 'Antarctica', kind: 'continent' },
    { id: 'asia', name: 'Asia', kind: 'continent' },
    { id: 'europe', name: 'Europe', kind: 'continent' },
    { id: 'north america', name: 'North America', kind: 'continent' },
    { id: 'south america', name: 'South America', kind: 'continent' },
    { id: 'oceania', name: 'Oceania', kind: 'continent' },
    { id: 'atlantic ocean', name: 'Atlantic Ocean', kind: 'ocean' },
    { id: 'pacific ocean', name: 'Pacific Ocean', kind: 'ocean' },
    { id: 'indian ocean', name: 'Indian Ocean', kind: 'ocean' },
    { id: 'arctic ocean', name: 'Arctic Ocean', kind: 'ocean' },
    { id: 'southern ocean', name: 'Southern Ocean', kind: 'ocean' },
  ],
  countries: [
    { code: 'AT', name: 'Austria' },
    { code: 'CA', name: 'Canada' },
    { code: 'CI', name: "Côte d'Ivoire" },
    { code: 'FR', name: 'France' },
  ],
  habitatTypes: [
    'forest',
    'tropical rainforest',
    'grassland',
    'savanna',
    'desert',
    'mountains',
    'wetland',
    'freshwater',
    'ocean',
    'deep sea',
    'underground',
  ],
  maxImages: 10,
  maxHabitatTypes: 5,
  maxRangeAreas: 12,
  maxRangeCountries: 50,
};

export function provideFormOptions() {
  return [
    {
      provide: FormOptionsService,
      useValue: { isConfigured: true, get: () => of(FORM_OPTIONS_FIXTURE) },
    },
    provideAdminRole('tester'),
  ];
}

export function provideAdminRole(role: 'none' | 'tester' | 'admin' = 'tester') {
  return {
    provide: AdminKeyService,
    useValue: { role: signal(role) },
  };
}
