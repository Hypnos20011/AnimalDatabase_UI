import { TestBed } from '@angular/core/testing';
import { AnimalImage } from '../animal-model/animal-image.model';
import { EvolutionStop } from './animal-evolution.model';
import { EvolutionTimeline } from './evolution-timeline';

const firstStop: EvolutionStop = {
  name: 'Pakicetus',
  isScientificName: true,
  date: '50',
  dateUnit: 'million years ago',
  isToday: false,
  relation: 'Early whale relative',
  short: 'Walked on land',
  text: 'A land animal near water.',
  found: 'Skull and bones',
  source: { label: 'Museum', url: 'https://example.org/source' },
  picture: {
    src: '/evolution/pakicetus.jpg',
    fit: 'contain',
    background: '#fff',
    kind: 'Artist drawing',
    attribution: 'Artist',
    sourcePageUrl: 'https://example.org/image',
    licenseName: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
};

const secondStop: EvolutionStop = {
  name: 'Narwhal',
  isScientificName: false,
  date: 'Today',
  dateUnit: '',
  isToday: true,
  relation: '',
  short: 'Lives in the Arctic',
  text: 'A toothed whale.',
  found: null,
  source: null,
  picture: null,
};

describe('EvolutionTimeline', () => {
  beforeEach(() => TestBed.configureTestingModule({ imports: [EvolutionTimeline] }));

  function createTimeline(
    stops: EvolutionStop[],
    dated = true,
    firstImage: AnimalImage | null = null,
  ) {
    const fixture = TestBed.createComponent(EvolutionTimeline);
    fixture.componentRef.setInput('stops', stops);
    fixture.componentRef.setInput('dated', dated);
    fixture.componentRef.setInput('firstImage', firstImage);
    fixture.detectChanges();
    return fixture;
  }

  it('selects a stop and updates the live detail panel', () => {
    const fixture = createTimeline([firstStop, secondStop]);
    const page = fixture.nativeElement as HTMLElement;
    const buttons = page.querySelectorAll<HTMLButtonElement>('.timeline-stop-button');

    expect(buttons[0].getAttribute('aria-pressed')).toBe('true');
    buttons[1].click();
    fixture.detectChanges();

    expect(buttons[0].getAttribute('aria-pressed')).toBe('false');
    expect(buttons[1].getAttribute('aria-pressed')).toBe('true');
    expect(page.querySelector('.selected-panel .selected-name')?.textContent?.trim()).toBe(
      'Narwhal',
    );
  });

  it('shows no image or credit for a stop without a picture', () => {
    const fixture = createTimeline([{ ...firstStop, picture: null }]);
    const page = fixture.nativeElement as HTMLElement;

    expect(page.querySelector('img')).toBeNull();
    expect(page.querySelector('app-image-credit')).toBeNull();
  });

  it('removes a picture and its credit when the picture fails to load', () => {
    const fixture = createTimeline([firstStop]);
    const page = fixture.nativeElement as HTMLElement;

    expect(page.querySelector('img')).not.toBeNull();
    page.querySelector('img')?.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(page.querySelector('img')).toBeNull();
    expect(page.querySelector('app-image-credit')).toBeNull();
  });

  it('uses the animal image for today with cover fit and its credit', () => {
    const firstImage = {
      id: 1,
      url: 'https://example.org/narwhal.jpg',
      media: {
        src: '/media/narwhal.webp',
        srcset: '/media/narwhal.webp 1x',
        width: 800,
        height: 600,
      },
      kind: 'Photograph',
      attribution: 'Photographer',
      sourcePageUrl: 'https://example.org/photo',
      licenseName: 'CC BY 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    } as AnimalImage;
    const fixture = createTimeline([secondStop], true, firstImage);
    const page = fixture.nativeElement as HTMLElement;
    const picture = page.querySelector<HTMLImageElement>('.timeline-thumb');

    expect(picture?.getAttribute('src')).toBe('/media/narwhal.webp');
    expect(picture?.alt).toBe('Narwhal');
    expect(picture?.style.objectFit).toBe('cover');
    expect(page.querySelector('.selected-panel .picture-kind')?.textContent?.trim()).toBe(
      'Photograph',
    );
    expect(page.querySelector('.selected-panel app-image-credit')).not.toBeNull();
  });

  it('marks an undated history so its arrow uses the dashed treatment', () => {
    const fixture = createTimeline([firstStop, secondStop], false);
    const page = fixture.nativeElement as HTMLElement;

    expect(page.querySelector('.timeline-wide')?.classList.contains('is-undated')).toBe(true);
    expect(page.querySelector('.timeline-list')?.classList.contains('is-undated')).toBe(true);
  });
});
