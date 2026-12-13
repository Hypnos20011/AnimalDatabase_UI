import { TestBed } from '@angular/core/testing';
import { ImageCredit } from './image-credit';

describe('ImageCredit', () => {
  beforeEach(() => TestBed.configureTestingModule({ imports: [ImageCredit] }));

  function render(values: Record<string, string | null>) {
    const fixture = TestBed.createComponent(ImageCredit);
    for (const [name, value] of Object.entries(values)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('renders linked artist and licence text on one credit line', () => {
    const element = render({
      attribution: 'Snowmanradio',
      sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Bird.jpg',
      licenseName: 'CC BY 2.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/2.0/',
    });

    expect(element.querySelector('.credit-line')?.textContent?.trim()).toBe(
      'Credit: Snowmanradio, CC BY 2.0',
    );
    const links = Array.from(element.querySelectorAll('a'));
    expect(links.map((link) => link.textContent)).toEqual(['Snowmanradio', 'CC BY 2.0']);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      'https://commons.wikimedia.org/wiki/File:Bird.jpg',
      'https://creativecommons.org/licenses/by/2.0/',
    ]);
    expect(links.every((link) => link.target === '_blank')).toBe(true);
    expect(links.every((link) => link.rel === 'noopener noreferrer')).toBe(true);
  });

  it('keeps an unlinked licence name and an artist without a licence in plain text', () => {
    const licenseOnly = render({ licenseName: 'Public domain', licenseUrl: null });
    expect(licenseOnly.querySelector('.credit-line')?.textContent?.trim()).toBe(
      'Credit: Public domain',
    );
    expect(licenseOnly.querySelector('a')).toBeNull();

    const artistOnly = render({ attribution: 'Forest photographer', sourcePageUrl: null });
    expect(artistOnly.querySelector('.credit-line')?.textContent?.trim()).toBe(
      'Credit: Forest photographer',
    );
    expect(artistOnly.querySelector('a')).toBeNull();

    const linkedArtist = render({
      attribution: 'Forest photographer',
      sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Okapi.jpg',
    });
    expect(linkedArtist.querySelector('.credit-line')?.textContent?.trim()).toBe(
      'Credit: Forest photographer',
    );
    expect(linkedArtist.querySelector('a')?.href).toBe(
      'https://commons.wikimedia.org/wiki/File:Okapi.jpg',
    );
  });

  it('does not link a licence when its URL is missing', () => {
    const element = render({
      attribution: 'Snowmanradio',
      sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Bird.jpg',
      licenseName: 'CC BY 2.0',
      licenseUrl: null,
    });

    expect(element.querySelector('.credit-line')?.textContent?.trim()).toBe(
      'Credit: Snowmanradio, CC BY 2.0',
    );
    expect(Array.from(element.querySelectorAll('a')).map((link) => link.textContent)).toEqual([
      'Snowmanradio',
    ]);
  });

  it('links a licence when no artist is provided and hides a fully empty credit', () => {
    const licenseOnly = render({
      licenseName: 'CC0',
      licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    });
    expect(licenseOnly.querySelector('.credit-line')?.textContent?.trim()).toBe('Credit: CC0');
    expect(licenseOnly.querySelector('a')?.href).toBe(
      'https://creativecommons.org/publicdomain/zero/1.0/',
    );

    const empty = render({ attribution: ' ', licenseName: null });
    expect(empty.querySelector('.credit-line')).toBeNull();
  });

  it('links an iNaturalist photographer to the observation and preserves the exact licence', () => {
    const element = render({
      attribution: 'iNaturalist photographer',
      sourcePageUrl: 'https://www.inaturalist.org/observations/363751429',
      licenseName: 'CC BY-NC-SA 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
    });

    expect(element.querySelector('.credit-line')?.textContent?.trim()).toBe(
      'Credit: iNaturalist photographer, CC BY-NC-SA 4.0',
    );
    expect(Array.from(element.querySelectorAll('a')).map((link) => link.href)).toEqual([
      'https://www.inaturalist.org/observations/363751429',
      'https://creativecommons.org/licenses/by-nc-sa/4.0/',
    ]);
  });
});
