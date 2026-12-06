import { TestBed } from '@angular/core/testing';
import { formatDate } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { appConfig } from '../../app.config';
import { AnimalService } from '../animal.service';
import { formatNumber } from '../format-range';
import { LanguageService } from './language.service';
import { isLanguage, SUPPORTED_LANGUAGES } from './languages';

describe('French', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  afterEach(() => {
    localStorage.clear();
    TestBed.inject(LanguageService).setLanguage('en');
  });

  it('is a supported language', () => {
    expect(SUPPORTED_LANGUAGES).toContain('fr');
    expect(isLanguage('fr')).toBe(true);
  });

  it('returns French UI text when French is stored', () => {
    localStorage.setItem('language', 'fr');
    const i18n = TestBed.inject(LanguageService);
    expect(i18n.t('nav.random')).toBe('Animal au hasard');
    expect(i18n.t('form.save')).not.toBe('Save');
  });

  it('switches to French and sets the html lang', () => {
    const i18n = TestBed.inject(LanguageService);
    i18n.setLanguage('fr');
    expect(i18n.t('detail.back')).toBe('Retour à la liste');
    expect(document.documentElement.lang).toBe('fr');
    expect(localStorage.getItem('language')).toBe('fr');
  });

  it('translates the wingspan label in all supported languages', () => {
    const i18n = TestBed.inject(LanguageService);
    i18n.setLanguage('en');
    expect(i18n.t('detail.wingspan')).toBe('Wingspan');
    i18n.setLanguage('de');
    expect(i18n.t('detail.wingspan')).toBe('Spannweite');
    i18n.setLanguage('fr');
    expect(i18n.t('detail.wingspan')).toBe('Envergure');
  });

  it('translates the tiny collection measure labels, intro and metric in all languages', () => {
    const i18n = TestBed.inject(LanguageService);

    i18n.setLanguage('en');
    expect(i18n.t('home.tiny')).toBe('Tiny ones');
    expect(i18n.t('collection.tiny.measure')).toBe('Measure');
    expect(i18n.t('collection.tiny.intro.wingspan')).toBe(
      'Animals with a wingspan of 15 cm or less, shortest first.',
    );
    expect(i18n.t('home.tiny.wingspanValue', { span: '12 cm' })).toBe('Wingspan up to 12 cm');

    i18n.setLanguage('de');
    expect(i18n.t('home.tiny')).toBe('Winzlinge');
    expect(i18n.t('collection.tiny.measure')).toBe('Maß');
    expect(i18n.t('collection.tiny.intro.wingspan')).toBe(
      'Tiere mit einer Spannweite von höchstens 15 cm, die kürzesten zuerst.',
    );
    expect(i18n.t('home.tiny.wingspanValue', { span: '12 cm' })).toBe('Spannweite bis zu 12 cm');

    i18n.setLanguage('fr');
    expect(i18n.t('home.tiny')).toBe('Tout petits');
    expect(i18n.t('collection.tiny.measure')).toBe('Mesure');
    expect(i18n.t('collection.tiny.intro.wingspan')).toBe(
      'Animaux dont l’envergure ne dépasse pas 15 cm, du plus court au plus long.',
    );
    expect(i18n.t('home.tiny.wingspanValue', { span: '12 cm' })).toBe('Envergure jusqu’à 12 cm');
  });

  it('translates the leg span label in all supported languages', () => {
    const i18n = TestBed.inject(LanguageService);
    i18n.setLanguage('en');
    expect(i18n.t('detail.legSpan')).toBe('Leg span');
    i18n.setLanguage('de');
    expect(i18n.t('detail.legSpan')).toBe('Beinspannweite');
    i18n.setLanguage('fr');
    expect(i18n.t('detail.legSpan')).toBe('Envergure des pattes');
  });

  it('translates live search suggestion counts in all supported languages', () => {
    const i18n = TestBed.inject(LanguageService);
    i18n.setLanguage('en');
    expect(i18n.tPlural('search.suggestions', 1)).toBe('1 suggestion available');
    expect(i18n.tPlural('search.suggestions', 2)).toBe('2 suggestions available');
    i18n.setLanguage('de');
    expect(i18n.tPlural('search.suggestions', 2)).toBe('2 Vorschläge verfügbar');
    i18n.setLanguage('fr');
    expect(i18n.tPlural('search.suggestions', 1)).toBe('1 suggestion disponible');
  });

  it('translates the plural habitat type labels in all supported languages', () => {
    const i18n = TestBed.inject(LanguageService);
    i18n.setLanguage('en');
    expect(i18n.t('form.habitatTypes')).toBe('Habitat types');
    expect(i18n.t('detail.habitatTypes')).toBe('Habitat types');
    i18n.setLanguage('de');
    expect(i18n.t('form.habitatTypes')).toBe('Lebensraumtypen');
    expect(i18n.t('detail.habitatTypes')).toBe('Lebensraumtypen');
    i18n.setLanguage('fr');
    expect(i18n.t('form.habitatTypes')).toBe('Types d’habitat');
    expect(i18n.t('detail.habitatTypes')).toBe('Types d’habitat');
  });

  it('uses French plural rules', () => {
    localStorage.setItem('language', 'fr');
    const i18n = TestBed.inject(LanguageService);
    expect(i18n.tPlural('list.count', 0)).toBe('0 animal');
    expect(i18n.tPlural('list.count', 1)).toBe('1 animal');
    expect(i18n.tPlural('list.count', 2)).toBe('2 animaux');
    expect(i18n.tPlural('list.count', 1000000)).toBe('1000000 animaux');
  });

  it('translates class, habitat and IUCN values', () => {
    localStorage.setItem('language', 'fr');
    const i18n = TestBed.inject(LanguageService);
    expect(i18n.tValue('class', 'bird')).toBe('Oiseau');
    expect(i18n.tValue('habitat', 'deep sea')).toBe('Grands fonds');
    expect(i18n.tValue('habitat', 'tropical rainforest')).toBe('Forêt tropicale humide');
    expect(i18n.tValue('habitat', 'savanna')).toBe('Savane');
    expect(i18n.tValue('iucn', 'endangered')).toBe('En danger');
    expect(i18n.tValue('iucn', 'not evaluated')).toBe('Non évalué');
  });

  it('has the French locale registered for dates and numbers', () => {
    expect(appConfig).toBeTruthy();
    expect(formatDate('2026-11-05', 'longDate', 'fr')).toBe('5 novembre 2026');
    expect(formatNumber(1.5, 1, 'fr')).toBe('1,5');
  });

  it('asks the API for French animal texts', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const service = TestBed.inject(AnimalService);
    const http = TestBed.inject(HttpTestingController);
    service.getAll('fr').subscribe();
    const request = http.expectOne((req) => req.url.endsWith('/animals'));
    expect(request.request.params.get('lang')).toBe('fr');
    request.flush([]);
    http.verify();
  });
});
