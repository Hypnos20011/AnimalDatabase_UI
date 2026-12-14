import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { Observable, of, Subject, throwError } from 'rxjs';
import { AnimalForm } from './animal-form';
import { AnimalService } from '../shared/animal.service';
import type { NewAnimal } from '../animal-model/animal.model';
import type { AiTextDraft } from '../animal-model/ai-text-draft.model';
import type { WikipediaImport } from '../animal-model/wikipedia-import.model';
import { FUN_FACT_MARKER } from '../shared/profile';
import { provideAdminRole, provideFormOptions } from './animal-form-test-support';

const testRoutes = [
  { path: 'animals', component: AnimalForm },
  { path: 'animals/:id', component: AnimalForm },
];

function wikiResponse(overrides: Partial<WikipediaImport> = {}): WikipediaImport {
  return {
    commonName: 'Shoebill',
    scientificName: 'Balaeniceps rex',
    family: null,
    taxonomicClass: null,
    lengthMmMin: null,
    lengthMmMax: null,
    heightMmMin: null,
    heightMmMax: null,
    weightGramsMin: null,
    weightGramsMax: null,
    lifespanMonthsMin: null,
    lifespanMonthsMax: null,
    iucnStatus: null,
    iucnTaxonId: null,
    habitat: null,
    suggestedHabitatTypes: [],
    profile: '\n\nFun fact: ',
    imageUrl: null,
    attribution: null,
    sourcePageUrl: null,
    licenseName: null,
    licenseUrl: null,
    sourceUrl: null,
    warnings: [],
    ...overrides,
  };
}

function draftResponse(overrides: Partial<AiTextDraft> = {}): AiTextDraft {
  return {
    profile: 'A three-sentence profile.',
    funFact: 'A two-sentence fun fact.',
    commonName: null,
    scientificName: null,
    sources: [],
    noGoodSources: false,
    message: null,
    warnings: [],
    dangerLevel: null,
    activityPattern: null,
    skittishness: null,
    handlingOk: null,
    ...overrides,
  };
}

function setup(
  role: 'none' | 'tester' | 'admin' = 'admin',
  overrides: {
    importFromWikipedia?: () => Observable<WikipediaImport>;
    draftTexts?: (request: unknown) => Observable<AiTextDraft>;
  } = {},
) {
  const service = {
    getAll: vi.fn(() => of([])),
    importFromWikipedia: vi.fn(overrides.importFromWikipedia ?? (() => of(wikiResponse()))),
    draftTexts: vi.fn(overrides.draftTexts ?? (() => of(draftResponse()))),
    create: vi.fn((_animal: NewAnimal) => of({ id: 21 })),
    update: vi.fn((_id: number, _animal: NewAnimal) => of({ id: 21 })),
  };
  TestBed.configureTestingModule({
    imports: [AnimalForm],
    providers: [
      provideFormOptions(),
      provideAdminRole(role),
      provideRouter(testRoutes),
      { provide: AnimalService, useValue: service },
    ],
  });
  const fixture = TestBed.createComponent(AnimalForm);
  fixture.detectChanges();
  return { fixture, form: fixture.componentInstance, service };
}

function button(fixture: ComponentFixture<AnimalForm>, text: string): HTMLButtonElement {
  const match = [...fixture.nativeElement.querySelectorAll('button')].find(
    (item) => item.textContent?.trim() === text,
  );
  if (!match) throw new Error(`Missing button: ${text}`);
  return match as HTMLButtonElement;
}

describe('AnimalForm AI text drafts', () => {
  it('fills measurements from Wikipedia during Fill in without duplicating default rows', () => {
    const { fixture, form, service } = setup('admin', {
      importFromWikipedia: () =>
        of(wikiResponse({ lengthMmMin: 1200, lengthMmMax: 1400, weightGramsMin: 5000 })),
    });
    form.wikiUrl.set('Shoebill');

    form.fillIn();
    fixture.detectChanges();

    expect(service.importFromWikipedia).toHaveBeenCalledOnce();
    expect(service.draftTexts).toHaveBeenCalledOnce();
    expect(form.measurementRows()).toEqual(['length', 'height', 'weight', 'lifespan']);
    expect(form.form.controls.lengthMin.value).not.toBeNull();
    expect(form.form.controls.weightMin.value).not.toBeNull();
  });

  it.each(['tester', 'none'] as const)('keeps the existing Fill in UI for %s role', (role) => {
    const { fixture, form, service } = setup(role);
    form.wikiUrl.set('Shoebill');
    form.fillIn();
    fixture.detectChanges();

    expect(service.importFromWikipedia).toHaveBeenCalledOnce();
    expect(service.draftTexts).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).not.toContain('Redraft text');
    expect(fixture.nativeElement.textContent).not.toContain('Each click costs a few cents.');
    expect(fixture.nativeElement.querySelector('.ai-draft-panel')).toBeNull();
  });

  it('shows the admin cost line, draft panel, and Redraft action before drafting', () => {
    const { fixture } = setup();
    expect(fixture.nativeElement.textContent.replace(/\s+/g, ' ')).toContain(
      'Fill in also writes an AI draft of the Profile and Did you know text. Each click costs a few cents.',
    );
    expect(fixture.nativeElement.querySelector('.ai-draft-panel')).not.toBeNull();
    expect(button(fixture, 'Redraft text')).toBeTruthy();
  });

  it('starts independent Wikipedia and draft requests from one admin Fill in click', () => {
    const importSubject = new Subject<WikipediaImport>();
    const draftSubject = new Subject<AiTextDraft>();
    const { fixture, form, service } = setup('admin', {
      importFromWikipedia: () => importSubject,
      draftTexts: () => draftSubject,
    });
    form.wikiUrl.set('Shoebill');
    form.fillIn();
    fixture.detectChanges();

    expect(service.importFromWikipedia).toHaveBeenCalledOnce();
    expect(service.draftTexts).toHaveBeenCalledOnce();
    expect(form.importing()).toBe(true);
    expect(form.drafting()).toBe(true);
    expect(button(fixture, 'Loading...').disabled).toBe(true);
    expect(button(fixture, 'Redraft text').disabled).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Writing a draft...');

    importSubject.next(wikiResponse());
    importSubject.complete();
    fixture.detectChanges();
    expect(form.importMessage()).toContain('Filled in 2 fields');
    expect(form.importing()).toBe(false);
    expect(form.drafting()).toBe(true);

    draftSubject.next(draftResponse());
    draftSubject.complete();
    fixture.detectChanges();
    expect(form.form.controls.profile.value).toBe(
      'A three-sentence profile.\n\nFun fact: A two-sentence fun fact.',
    );
    expect(form.drafting()).toBe(false);
  });

  it('lets the draft finish before the independent Wikipedia import', () => {
    const importSubject = new Subject<WikipediaImport>();
    const draftSubject = new Subject<AiTextDraft>();
    const { form } = setup('admin', {
      importFromWikipedia: () => importSubject,
      draftTexts: () => draftSubject,
    });
    form.wikiUrl.set('Shoebill');
    form.fillIn();
    draftSubject.next(draftResponse());
    draftSubject.complete();
    expect(form.form.controls.profile.value).toContain('Fun fact:');
    expect(form.importing()).toBe(true);
    importSubject.next(wikiResponse());
    importSubject.complete();
    expect(form.form.controls.profile.value).toContain('Fun fact:');
    expect(form.importMessage()).toContain('Filled in 2 fields');
  });

  it('keeps the draft running when the Wikipedia request fails', () => {
    const draftSubject = new Subject<AiTextDraft>();
    const { form } = setup('admin', {
      importFromWikipedia: () =>
        throwError(() => new HttpErrorResponse({ status: 404, error: 'Not found' })),
      draftTexts: () => draftSubject,
    });
    form.wikiUrl.set('Shoebill');
    form.fillIn();
    expect(form.importError()).toBe('Not found');
    expect(form.drafting()).toBe(true);
    draftSubject.next(draftResponse());
    draftSubject.complete();
    expect(form.form.controls.profile.value).toContain('Fun fact:');
  });

  it('keeps the Wikipedia import running when the draft request fails', () => {
    const importSubject = new Subject<WikipediaImport>();
    const { form } = setup('admin', {
      importFromWikipedia: () => importSubject,
      draftTexts: () =>
        throwError(() => new HttpErrorResponse({ status: 503, error: 'AI offline' })),
    });
    form.wikiUrl.set('Shoebill');
    form.fillIn();
    expect(form.draftError()).toBe('AI offline');
    expect(form.importing()).toBe(true);
    importSubject.next(wikiResponse());
    importSubject.complete();
    expect(form.importMessage()).toContain('Filled in 2 fields');
  });

  it('does not apply or count the Wikipedia profile for admins', () => {
    const admin = setup('admin');
    admin.form.wikiUrl.set('Shoebill');
    admin.form.importFromWikipedia();
    expect(admin.form.form.controls.profile.value).toBe('\n\nFun fact: ');
    expect(admin.form.importMessage()).toContain('Filled in 2 fields');
    expect(
      (admin.form as unknown as { importedValues: Map<string, unknown> }).importedValues.has(
        'profile',
      ),
    ).toBe(false);
  });

  it('keeps applying the Wikipedia profile for testers', () => {
    const tester = setup('tester');
    tester.form.wikiUrl.set('Shoebill');
    tester.form.importFromWikipedia();
    expect(tester.form.form.controls.profile.value).toBe('\n\nFun fact: ');
    expect(tester.form.importMessage()).toContain('Filled in 3 fields');
  });

  it('builds a trimmed request from the form and converts Wikipedia links to article names', () => {
    const { form, service } = setup('admin', { draftTexts: () => new Subject<AiTextDraft>() });
    form.wikiUrl.set('https://en.wikipedia.org/wiki/Blue-footed_Booby%20Bird#Range');
    form.form.patchValue({
      commonName: '  Blue-footed booby  ',
      scientificName: '  Sula nebouxii  ',
      taxonomicClass: '  bird  ',
    });
    form.requestDraft('redraft');

    expect(service.draftTexts).toHaveBeenCalledWith({
      name: 'Blue-footed Booby Bird',
      commonName: 'Blue-footed booby',
      scientificName: 'Sula nebouxii',
      taxonomicClass: 'bird',
    });
  });

  it('does not call the API without an animal name', () => {
    const { form, service } = setup('admin');
    form.requestDraft('redraft');
    expect(service.draftTexts).not.toHaveBeenCalled();
    expect(form.draftError()).toBe('Enter an animal name first.');
  });

  it('applies draft text, fills empty names, suggests different names, and displays safe sources', () => {
    const { fixture, form } = setup('admin', {
      draftTexts: () =>
        of(
          draftResponse({
            commonName: 'Blue-footed booby',
            scientificName: 'Sula nebouxii',
            sources: [
              { title: 'Trusted source', url: 'https://example.org/study' },
              { title: 'Unsafe', url: 'javascript:alert(1)' },
              { title: 'Relative', url: '/relative/source' },
            ],
            warnings: ['The profile has four sentences instead of three.'],
          }),
        ),
    });
    form.wikiUrl.set('Shoebill');
    form.form.controls.commonName.setValue('Shoebill');
    form.requestDraft('redraft');
    fixture.detectChanges();

    expect(form.form.controls.profile.value).toBe(
      'A three-sentence profile.\n\nFun fact: A two-sentence fun fact.',
    );
    expect(form.form.controls.profile.dirty).toBe(true);
    expect(form.form.controls.scientificName.value).toBe('Sula nebouxii');
    expect(form.form.controls.scientificName.dirty).toBe(true);
    expect(form.draftNameSuggestions()).toEqual([
      { field: 'commonName', value: 'Blue-footed booby' },
    ]);
    expect(form.draftWarnings()).toEqual(['The profile has four sentences instead of three.']);
    expect(form.safeDraftSources()).toHaveLength(1);
    const link = fixture.nativeElement.querySelector('.ai-draft-sources a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('https://example.org/study');
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noopener noreferrer');
    expect(fixture.nativeElement.querySelector('.ai-draft-sources li .hint').textContent).toBe(
      '· example.org',
    );
    expect(fixture.nativeElement.textContent).toContain('Draft — check before saving');
  });

  it('fills only empty game facts from Fill in and keeps existing values when suggestions are null', () => {
    const { fixture, form } = setup('admin', {
      draftTexts: () =>
        of(
          draftResponse({
            dangerLevel: 'Dangerous',
            activityPattern: null,
            skittishness: 'High',
            handlingOk: true,
          }),
        ),
    });
    form.wikiUrl.set('Shoebill');
    form.form.patchValue({
      dangerLevel: 'Harmless',
      activityPattern: 'Nocturnal',
      skittishness: '',
      handlingOk: 'false',
    });

    form.fillIn();
    fixture.detectChanges();

    expect(form.form.controls.dangerLevel.value).toBe('Harmless');
    expect(form.form.controls.activityPattern.value).toBe('Nocturnal');
    expect(form.form.controls.skittishness.value).toBe('High');
    expect(form.form.controls.skittishness.dirty).toBe(true);
    expect(form.form.controls.handlingOk.value).toBe('false');
  });

  it.each([
    [true, 'true'],
    [false, 'false'],
  ] as const)('maps handling suggestion %s to the existing Yes/No option', (suggestion, expected) => {
    const { form } = setup('admin', {
      draftTexts: () => of(draftResponse({ handlingOk: suggestion })),
    });
    form.wikiUrl.set('Shoebill');
    form.requestDraft('redraft');

    expect(form.form.controls.handlingOk.value).toBe(expected);
    expect(form.form.controls.handlingOk.dirty).toBe(true);
  });

  it('uses a suggested common name and removes that suggestion', () => {
    const { fixture, form } = setup('admin', {
      draftTexts: () => of(draftResponse({ commonName: 'Blue-footed booby' })),
    });
    form.wikiUrl.set('Shoebill');
    form.form.controls.commonName.setValue('Shoebill');
    form.requestDraft('redraft');
    fixture.detectChanges();
    button(fixture, 'Use').click();

    expect(form.form.controls.commonName.value).toBe('Blue-footed booby');
    expect(form.form.controls.commonName.dirty).toBe(true);
    expect(form.draftNameSuggestions()).toEqual([]);
  });

  it('does not suggest names that match after case and whitespace normalization', () => {
    const { form } = setup('admin', {
      draftTexts: () =>
        of(draftResponse({ commonName: ' BLUE   FOOTED BOOBY ', scientificName: 'SULA NEBOUXII' })),
    });
    form.wikiUrl.set('Shoebill');
    form.form.patchValue({ commonName: 'Blue Footed Booby', scientificName: 'sula nebouxii' });
    form.requestDraft('redraft');
    expect(form.draftNameSuggestions()).toEqual([]);
  });

  it('asks before replacing existing text and applies names and sources only after confirmation', () => {
    const { fixture, form } = setup('admin', {
      draftTexts: () =>
        of(
          draftResponse({
            commonName: 'Blue-footed booby',
            sources: [{ title: 'Trusted source', url: 'https://example.org' }],
          }),
        ),
    });
    form.wikiUrl.set('Shoebill');
    form.form.patchValue({ profile: 'My own profile.', commonName: 'Shoebill' });
    form.requestDraft('redraft');
    fixture.detectChanges();

    expect(form.form.controls.profile.value).toBe('My own profile.');
    expect(fixture.nativeElement.textContent.replace(/\s+/g, ' ')).toContain('Replace your text?');
    expect(fixture.nativeElement.textContent.replace(/\s+/g, ' ')).toContain(
      'The Profile box already has text. Replace the Profile and Did you know text with the AI draft?',
    );
    expect(form.form.controls.commonName.value).toBe('Shoebill');
    expect(fixture.nativeElement.querySelector('.ai-draft-sources')).toBeNull();

    button(fixture, 'Yes, replace it').click();
    fixture.detectChanges();
    expect(form.form.controls.profile.value).toContain('Fun fact:');
    expect(form.form.controls.commonName.value).toBe('Shoebill');
    expect(form.draftNameSuggestions()).toEqual([
      { field: 'commonName', value: 'Blue-footed booby' },
    ]);
    expect(fixture.nativeElement.querySelector('.ai-draft-sources a')).not.toBeNull();
  });

  it('keeps existing text and clears draft details when the user declines replacement or presses Escape', () => {
    const { fixture, form } = setup('admin', {
      draftTexts: () =>
        of(
          draftResponse({
            commonName: 'Blue-footed booby',
            sources: [{ title: 'Trusted source', url: 'https://example.org' }],
          }),
        ),
    });
    form.wikiUrl.set('Shoebill');
    form.form.patchValue({ profile: 'My own profile.', commonName: 'Shoebill' });
    form.requestDraft('redraft');
    fixture.detectChanges();
    button(fixture, 'No, keep mine').click();
    fixture.detectChanges();
    expect(form.form.controls.profile.value).toBe('My own profile.');
    expect(form.draftHint()).toBe('Kept your text.');
    expect(form.draftSources()).toEqual([]);
    expect(form.draftNameSuggestions()).toEqual([]);
    expect(form.draftApplied()).toBe(false);

    form.requestDraft('redraft');
    fixture.detectChanges();
    const confirmation = fixture.nativeElement.querySelector(
      '.ai-draft-confirmation',
    ) as HTMLElement;
    confirmation.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(form.form.controls.profile.value).toBe('My own profile.');
    expect(form.draftHint()).toBe('Kept your text.');
  });

  it('treats a whitespace-only profile as empty', () => {
    const { fixture, form } = setup();
    form.wikiUrl.set('Shoebill');
    form.form.controls.profile.setValue('   \n  ');
    form.requestDraft('redraft');
    fixture.detectChanges();
    expect(form.form.controls.profile.value).toBe(
      'A three-sentence profile.\n\nFun fact: A two-sentence fun fact.',
    );
    expect(form.pendingDraft()).toBeNull();
    expect(fixture.nativeElement.querySelector('.ai-draft-confirmation')).toBeNull();
  });

  it('shows no-good-sources feedback without changing the form', () => {
    const { fixture, form } = setup('admin', {
      importFromWikipedia: () => of(wikiResponse()),
      draftTexts: () =>
        of(
          draftResponse({
            profile: null,
            funFact: null,
            noGoodSources: true,
            message:
              "Couldn't find good scientific sources for this animal, so no draft was written.",
          }),
        ),
    });
    form.wikiUrl.set('Shoebill');
    form.fillIn();
    fixture.detectChanges();
    expect(form.importMessage()).toContain('Filled in 2 fields');
    expect(form.form.controls.profile.value).toBe(FUN_FACT_MARKER);
    expect(form.draftHint()).toContain("Couldn't find good scientific sources");
    expect(form.draftSources()).toEqual([]);
    expect(form.draftApplied()).toBe(false);
  });

  it.each([
    [400, 'Enter an animal name first.'],
    [429, 'Too many AI drafts this hour. Wait a few minutes and try again.'],
    [502, 'The AI service is busy right now. Try again in a minute.'],
    [503, "AI drafts aren't set up on the server yet."],
    [504, 'The AI took too long. Try again.'],
  ])('shows the API text for status %s', (status, message) => {
    const { form } = setup('admin', {
      draftTexts: () =>
        throwError(() => new HttpErrorResponse({ status, error: message, statusText: 'Error' })),
    });
    form.wikiUrl.set('Shoebill');
    form.requestDraft('redraft');
    expect(form.draftError()).toBe(message);
    expect(form.form.controls.profile.value).toBe(FUN_FACT_MARKER);
    expect(form.drafting()).toBe(false);
  });

  it.each([
    [403, 'The AI draft needs the admin key.'],
    [0, "Couldn't reach the server. Try again."],
    [500, 'The AI draft failed. Try again.'],
  ])('maps status %s to the expected draft error', (status, message) => {
    const { form } = setup('admin', {
      draftTexts: () =>
        throwError(() => new HttpErrorResponse({ status, error: 'ignored', statusText: 'Error' })),
    });
    form.wikiUrl.set('Shoebill');
    form.requestDraft('redraft');
    expect(form.draftError()).toBe(message);
    expect(form.form.controls.profile.value).toBe(FUN_FACT_MARKER);
  });

  it('clears prior sources on the next draft and on form reset', () => {
    const pending = new Subject<AiTextDraft>();
    const draftTexts = vi
      .fn<(request: unknown) => Observable<AiTextDraft>>()
      .mockReturnValueOnce(
        of(draftResponse({ sources: [{ title: 'Source', url: 'https://example.org' }] })),
      )
      .mockReturnValueOnce(pending);
    const { form } = setup('admin', {
      draftTexts,
    });
    form.wikiUrl.set('Shoebill');
    form.requestDraft('redraft');
    expect(form.draftSources()).toHaveLength(1);
    form.requestDraft('redraft');
    expect(form.draftSources()).toEqual([]);
    form.addAnother();
    expect(form.draftSources()).toEqual([]);
    expect(form.draftApplied()).toBe(false);
  });

  it('redrafts without invoking the Wikipedia import', () => {
    const { form, service } = setup();
    form.wikiUrl.set('Shoebill');
    form.requestDraft('redraft');
    expect(service.draftTexts).toHaveBeenCalledOnce();
    expect(service.importFromWikipedia).not.toHaveBeenCalled();
  });

  it('cancels a pending draft when adding another animal or saving', () => {
    const draftSubject = new Subject<AiTextDraft>();
    const { form, service } = setup('admin', { draftTexts: () => draftSubject });
    form.wikiUrl.set('Shoebill');
    form.requestDraft('redraft');
    form.addAnother();
    draftSubject.next(draftResponse());
    expect(form.form.controls.profile.value).toBe(FUN_FACT_MARKER);
    expect(form.draftApplied()).toBe(false);

    const saveSubject = new Subject<AiTextDraft>();
    service.draftTexts.mockReturnValue(saveSubject);
    form.wikiUrl.set('Shoebill');
    form.requestDraft('redraft');
    form['save']();
    saveSubject.next(draftResponse());
    expect(form.form.controls.profile.value).toBe(FUN_FACT_MARKER);
    expect(form.draftApplied()).toBe(false);
    expect(service.create).toHaveBeenCalledOnce();
  });

  it('does not add draft-only data to the create request body', () => {
    const { form, service } = setup('admin', {
      draftTexts: () =>
        of(draftResponse({ sources: [{ title: 'Source', url: 'https://example.org' }] })),
    });
    form.wikiUrl.set('Shoebill');
    form.requestDraft('redraft');
    form['save']();
    const body = service.create.mock.calls[0][0] as NewAnimal & Record<string, unknown>;
    expect(body).toHaveProperty(
      'profile',
      'A three-sentence profile.\n\nFun fact: A two-sentence fun fact.',
    );
    expect(body).not.toHaveProperty('sources');
    expect(body).not.toHaveProperty('draft');
    expect(body).not.toHaveProperty('warnings');
  });

  it('ignores a late draft response after the component is destroyed', () => {
    const draftSubject = new Subject<AiTextDraft>();
    const { fixture, form } = setup('admin', { draftTexts: () => draftSubject });
    form.wikiUrl.set('Shoebill');
    form.requestDraft('redraft');
    fixture.destroy();
    draftSubject.next(draftResponse());
    expect(form.form.controls.profile.value).toBe(FUN_FACT_MARKER);
    expect(form.draftApplied()).toBe(false);
  });
});
