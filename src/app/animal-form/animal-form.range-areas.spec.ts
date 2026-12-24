import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AnimalForm } from './animal-form';
import { Animal, NewAnimal } from '../animal-model/animal.model';
import { AnimalCatalogService } from '../shared/animal-catalog.service';
import { AnimalService } from '../shared/animal.service';
import { FormOptionsService } from '../shared/form-options.service';
import {
  FORM_OPTIONS_FIXTURE,
  provideAdminRole,
  provideFormOptions,
} from './animal-form-test-support';

describe('AnimalForm range areas', () => {
  beforeEach(() => TestBed.resetTestingModule());

  function savedAnimal(rangeAreas: string[] = ['oceania']): Animal {
    return {
      id: 185,
      commonName: 'Great spotted kiwi',
      scientificName: 'Apteryx haastii',
      family: 'Apterygidae',
      taxonomicClass: 'bird',
      lengthMmMin: null,
      lengthMmMax: null,
      wingspanMmMin: null,
      wingspanMmMax: null,
      legSpanMmMin: null,
      legSpanMmMax: null,
      heightMmMin: null,
      heightMmMax: null,
      weightGramsMin: null,
      weightGramsMax: null,
      lifespanMonthsMin: null,
      lifespanMonthsMax: null,
      iucnStatus: 'least concern',
      iucnTaxonId: null,
      habitat: 'Forest',
      habitatTypes: ['forest'],
      rangeAreas,
      rangeRegion: 'New Zealand',
      dangerLevel: null,
      activityPattern: null,
      skittishness: null,
      handlingOk: null,
      rangeKind: 'endemicTo',
      endemicTo: 'New Zealand',
      profile: null,
      sourceUrl: null,
      thumbnailUrl: null,
      thumbnail: null,
      status: 'approved',
      submittedBy: 'admin',
      reviewedAt: null,
      reviewNote: null,
      createdAt: '',
      updatedAt: '',
    };
  }

  function setup(
    options: {
      role?: 'admin' | 'tester';
      id?: string;
      rangeAreas?: string[];
      maxRangeAreas?: number;
    } = {},
  ) {
    const animal = savedAnimal(options.rangeAreas);
    const service = {
      getAll: vi.fn(() => of([animal])),
      getById: vi.fn(() => of(animal)),
      getImages: vi.fn(() => of([])),
      update: vi.fn((_id: number, request: NewAnimal) => of({ ...animal, ...request } as Animal)),
      create: vi.fn((_request: NewAnimal) => of(animal)),
    };
    TestBed.configureTestingModule({
      imports: [AnimalForm],
      providers: [
        ...provideFormOptions(),
        provideAdminRole(options.role ?? 'admin'),
        provideRouter([]),
        { provide: AnimalService, useValue: service },
        { provide: AnimalCatalogService, useValue: { invalidate: vi.fn() } },
        ...(options.maxRangeAreas === undefined
          ? []
          : [
              {
                provide: FormOptionsService,
                useValue: {
                  isConfigured: true,
                  get: () => of({ ...FORM_OPTIONS_FIXTURE, maxRangeAreas: options.maxRangeAreas }),
                  getEndemicPlaces: () => of([]),
                },
              },
            ]),
      ],
    });
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(AnimalForm);
    if (options.id) fixture.componentRef.setInput('id', options.id);
    fixture.detectChanges();
    return {
      fixture,
      form: fixture.componentInstance,
      element: fixture.nativeElement as HTMLElement,
      service,
    };
  }

  function save(form: AnimalForm): void {
    form.submit();
    for (let attempt = 0; form.review() && attempt < 10; attempt++) form.answerYes();
  }

  it('groups the finer areas, keeps Southeast Asia beside Asia, and offers no Oceania checkbox', () => {
    const { form, element } = setup({ role: 'tester' });
    const groups = form.rangeAreaGroups();

    expect(groups.map((group) => group.label)).toEqual([
      'Continents',
      'Oceania regions',
      'Oceans',
      'Worldwide',
    ]);
    expect(groups[0].areas.map((area) => area.id)).toEqual([
      'africa',
      'antarctica',
      'asia',
      'southeast asia',
      'europe',
      'north america',
      'south america',
    ]);
    expect(groups[1].areas.map((area) => area.id)).toEqual([
      'australia',
      'new zealand',
      'new guinea',
      'pacific islands',
    ]);
    expect(element.querySelector('.range-area-picker [data-range-area-id="oceania"]')).toBeNull();
    expect(element.querySelector('#game-range-hint')?.textContent).toContain(
      'Choose one or more regions or oceans, or Worldwide.',
    );
    form.toggleRangeArea('asia');
    form.toggleRangeArea('southeast asia');
    expect(form.selectedRangeAreas()).toEqual(['asia', 'southeast asia']);
  });

  it('keeps the legacy Oceania chip and sends it unchanged until it is removed', () => {
    const { fixture, form, element, service } = setup({ id: '185' });
    fixture.detectChanges();

    expect(form.selectedRangeAreas()).toEqual(['oceania']);
    expect(element.querySelector('.selected-range-areas')?.textContent).toContain(
      'Oceania (legacy)',
    );
    expect(element.querySelector('.range-area-legacy-hint')?.textContent).toContain(
      'Oceania was replaced by Australia, New Zealand, New Guinea and Pacific Islands.',
    );
    expect(element.querySelector('.range-area-picker [data-range-area-id="oceania"]')).toBeNull();

    form.form.controls.profile.setValue('Updated profile text.');
    save(form);
    expect(service.update.mock.calls[0]?.[1].rangeAreas).toEqual(['oceania']);

    form.removeRangeArea('oceania');
    form.toggleRangeArea('new zealand');
    save(form);
    expect(service.update.mock.calls[1]?.[1].rangeAreas).toEqual(['new zealand']);
    expect(form.selectedRangeAreas()).toEqual(['new zealand']);
  });

  it('keeps unknown stored ids visible and in the update payload', () => {
    const { form, service } = setup({ id: '185', rangeAreas: ['oceania', 'old-range-area'] });

    expect(form.selectedRangeAreas()).toEqual(['oceania', 'old-range-area']);
    expect(form.rangeAreaName('old-range-area')).toBe('old-range-area');
    save(form);

    expect(service.update.mock.calls[0]?.[1].rangeAreas).toEqual(['oceania', 'old-range-area']);
  });

  it('omits rangeAreas from a tester edit until a range area is changed', () => {
    const { form, service } = setup({ role: 'tester', id: '185', rangeAreas: ['africa'] });

    form.form.controls.profile.setValue('Updated profile text.');
    save(form);

    expect(service.update).toHaveBeenCalledOnce();
    expect(service.update.mock.calls[0]?.[1]).not.toHaveProperty('rangeAreas');
  });

  it('includes rangeAreas after a tester changes them on edit', () => {
    const { form, service } = setup({ role: 'tester', id: '185', rangeAreas: ['africa'] });

    form.toggleRangeArea('asia');
    save(form);

    expect(service.update.mock.calls[0]?.[1].rangeAreas).toEqual(['africa', 'asia']);
  });

  it('includes rangeAreas when a tester selects them on create', () => {
    const { form, service } = setup({ role: 'tester' });
    form.form.patchValue({
      commonName: 'Great spotted kiwi',
      iucnStatus: 'least concern',
      habitatTypes: ['forest'],
      rangeRegion: 'New Zealand',
    });
    form.toggleRangeArea('new zealand');
    save(form);

    expect(service.create).toHaveBeenCalledOnce();
    expect(service.create.mock.calls[0]?.[0]).toMatchObject({ rangeAreas: ['new zealand'] });
  });

  it('ignores another range area after the allowed limit is reached', () => {
    const { form } = setup({ role: 'admin' });
    const areas = [
      'africa',
      'antarctica',
      'asia',
      'southeast asia',
      'europe',
      'north america',
      'south america',
      'australia',
      'new zealand',
      'new guinea',
      'pacific islands',
      'atlantic ocean',
    ];
    for (const area of areas) form.toggleRangeArea(area);

    expect(form.selectedRangeAreas()).toEqual(areas);
    expect(form.isRangeAreaDisabled('pacific ocean')).toBe(true);
    form.toggleRangeArea('pacific ocean');
    expect(form.selectedRangeAreas()).toEqual(areas);
  });

  it('honors a lower range-area cap from the form options API', () => {
    const { form } = setup({ role: 'admin', maxRangeAreas: 2 });
    form.toggleRangeArea('africa');
    form.toggleRangeArea('asia');
    form.toggleRangeArea('europe');

    expect(form.selectedRangeAreas()).toEqual(['africa', 'asia']);
    expect(form.isRangeAreaDisabled('europe')).toBe(true);
  });

  it('disables every other range area while Worldwide is selected', () => {
    const { form, element, fixture } = setup({ role: 'admin' });
    form.toggleRangeArea('worldwide');
    fixture.detectChanges();

    expect(form.isRangeAreaDisabled('worldwide')).toBe(false);
    expect(form.isRangeAreaDisabled('africa')).toBe(true);
    expect(form.isRangeAreaDisabled('pacific ocean')).toBe(true);
    expect(
      element.querySelector<HTMLInputElement>('[data-range-area-id="africa"]')?.disabled,
    ).toBe(true);
    expect(
      element.querySelector<HTMLInputElement>('[data-range-area-id="worldwide"]')?.disabled,
    ).toBe(false);
  });
});

