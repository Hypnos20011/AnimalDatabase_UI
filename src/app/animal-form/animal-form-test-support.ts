import { signal } from '@angular/core';
import { FormOptionsService, type FormOptions } from '../shared/form-options.service';
import { HABITAT_TYPES } from '../shared/habitat-types';
import { AdminKeyService } from '../admin/admin-key.service';
import { of, type Observable } from 'rxjs';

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
    { id: 'southeast asia', name: 'Southeast Asia', kind: 'region' },
    { id: 'europe', name: 'Europe', kind: 'continent' },
    { id: 'north america', name: 'North America', kind: 'continent' },
    { id: 'south america', name: 'South America', kind: 'continent' },
    { id: 'australia', name: 'Australia', kind: 'region' },
    { id: 'new zealand', name: 'New Zealand', kind: 'region' },
    { id: 'new guinea', name: 'New Guinea', kind: 'region' },
    { id: 'pacific islands', name: 'Pacific Islands', kind: 'region' },
    { id: 'atlantic ocean', name: 'Atlantic Ocean', kind: 'ocean' },
    { id: 'pacific ocean', name: 'Pacific Ocean', kind: 'ocean' },
    { id: 'indian ocean', name: 'Indian Ocean', kind: 'ocean' },
    { id: 'arctic ocean', name: 'Arctic Ocean', kind: 'ocean' },
    { id: 'southern ocean', name: 'Southern Ocean', kind: 'ocean' },
  ],
  habitatTypes: [...HABITAT_TYPES],
  maxImages: 10,
  maxHabitatTypes: 5,
  maxRangeAreas: 12,
};

export function provideFormOptions(getEndemicPlaces?: () => Observable<string[]>) {
  return [
    {
      provide: FormOptionsService,
      useValue: {
        isConfigured: true,
        get: () => of(FORM_OPTIONS_FIXTURE),
        getEndemicPlaces:
          getEndemicPlaces ?? (() => of(['Lord Howe Island', 'Madagascar', 'São Tomé'])),
      },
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
