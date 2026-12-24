import { sameName, wikimediaEnlargedUrl, wikimediaSrcset } from './wikimedia-image';

const base = 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/00/Axolotl_ganz.jpg/';

describe('wikimediaSrcset', () => {
  it('lists standard widths up to the stored thumbnail width', () => {
    expect(wikimediaSrcset(`${base}1280px-Axolotl_ganz.jpg`)).toBe(
      `${base}250px-Axolotl_ganz.jpg 250w, ${base}500px-Axolotl_ganz.jpg 500w, ` +
        `${base}960px-Axolotl_ganz.jpg 960w, ${base}1280px-Axolotl_ganz.jpg 1280w`,
    );
  });

  it('never asks for a thumbnail wider than the stored one', () => {
    expect(wikimediaSrcset(`${base}500px-Axolotl_ganz.jpg`)).toBe(
      `${base}250px-Axolotl_ganz.jpg 250w, ${base}500px-Axolotl_ganz.jpg 500w`,
    );
  });

  it('keeps encoded file names intact', () => {
    const url =
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b0/Tiger_%28P%29.jpg/960px-Tiger_%28P%29.jpg';
    expect(wikimediaSrcset(url)).toContain(
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b0/Tiger_%28P%29.jpg/250px-Tiger_%28P%29.jpg 250w',
    );
  });

  it('offers standard thumbnail widths for an original JPEG without listing the original', () => {
    const root = 'https://upload.wikimedia.org/wikipedia/commons';
    const original = `${root}/9/9f/Okapia_%2817zz%29.jpg`;
    const srcset = wikimediaSrcset(original)!;
    expect(srcset).toBe(
      `${root}/thumb/9/9f/Okapia_%2817zz%29.jpg/250px-Okapia_%2817zz%29.jpg 250w, ` +
        `${root}/thumb/9/9f/Okapia_%2817zz%29.jpg/500px-Okapia_%2817zz%29.jpg 500w, ` +
        `${root}/thumb/9/9f/Okapia_%2817zz%29.jpg/960px-Okapia_%2817zz%29.jpg 960w, ` +
        `${root}/thumb/9/9f/Okapia_%2817zz%29.jpg/1280px-Okapia_%2817zz%29.jpg 1280w`,
    );
    expect(srcset).not.toContain(original);
  });

  it('offers standard thumbnail widths for an original PNG without listing the original', () => {
    const root = 'https://upload.wikimedia.org/wikipedia/commons';
    const original = `${root}/9/9f/Okapia.png`;
    const srcset = wikimediaSrcset(original)!;
    expect(srcset).toContain(`${root}/thumb/9/9f/Okapia.png/1280px-Okapia.png 1280w`);
    expect(srcset).not.toContain(original);
  });

  it('builds thumbnail candidates for originals with query suffixes', () => {
    const root = 'https://upload.wikimedia.org/wikipedia/commons';
    const original = `${root}/e/ef/Condylura.jpg?utm_source=api&thumbnail_unscaled`;
    expect(wikimediaSrcset(original)).toContain(
      `${root}/thumb/e/ef/Condylura.jpg/1280px-Condylura.jpg 1280w`,
    );
  });

  it('gives nothing for originals it cannot resize safely', () => {
    const root = 'https://upload.wikimedia.org/wikipedia/commons';
    expect(wikimediaSrcset(`${root}/9/9f/Okapia.svg`)).toBeNull();
    expect(wikimediaSrcset(`${root}/9/9f/Okapia.gif`)).toBeNull();
    expect(wikimediaSrcset('https://example.com/wikipedia/commons/9/9f/Okapia.jpg')).toBeNull();
  });

  it('gives nothing for other hosts and tiny thumbnails', () => {
    expect(wikimediaSrcset('https://example.com/thumb/a/1280px-a.jpg')).toBeNull();
    expect(
      wikimediaSrcset(
        'https://upload.wikimedia.org.evil.com/wikipedia/commons/thumb/0/00/Axolotl_ganz.jpg/1280px-Axolotl_ganz.jpg',
      ),
    ).toBeNull();
    expect(
      wikimediaSrcset(
        'https://example.com/wikipedia/commons/thumb/0/00/Axolotl_ganz.jpg/1280px-Axolotl_ganz.jpg',
      ),
    ).toBeNull();
    expect(wikimediaSrcset(`${base}250px-Axolotl_ganz.jpg`)).toBeNull();
    expect(wikimediaSrcset(null)).toBeNull();
  });
});

describe('wikimediaEnlargedUrl', () => {
  const thumbnail =
    'https://upload.wikimedia.org/wikipedia/commons/thumb/0/00/Axolotl_ganz.jpg/500px-Axolotl_ganz.jpg';

  it('keeps an original Wikimedia URL unchanged', () => {
    const original = 'https://upload.wikimedia.org/wikipedia/commons/0/00/Axolotl_ganz.jpg';
    expect(wikimediaEnlargedUrl(original)).toBe(original);
  });

  it('upgrades a small Wikimedia thumbnail to 1280px', () => {
    expect(wikimediaEnlargedUrl(thumbnail)).toBe(
      'https://upload.wikimedia.org/wikipedia/commons/thumb/0/00/Axolotl_ganz.jpg/1280px-Axolotl_ganz.jpg',
    );
  });

  it('keeps a 1280px thumbnail unchanged', () => {
    const large = thumbnail.replace('500px-', '1280px-');
    expect(wikimediaEnlargedUrl(large)).toBe(large);
  });

  it('keeps a known original that is no wider than 1280px unchanged', () => {
    expect(wikimediaEnlargedUrl(thumbnail, 1200)).toBe(thumbnail);
  });

  it('uses the 1280px thumbnail when the known original is wider', () => {
    expect(wikimediaEnlargedUrl(thumbnail, 1600)).toContain('/1280px-Axolotl_ganz.jpg');
  });

  it.each(['upload', 'thumb'] as const)('handles the %s.wikimedia.org host', (host) => {
    const url = thumbnail.replace('upload.wikimedia.org', `${host}.wikimedia.org`);
    expect(wikimediaEnlargedUrl(url)).toContain('/1280px-Axolotl_ganz.jpg');
  });

  it('keeps non-Wikimedia URLs unchanged', () => {
    const url = 'https://photos.example.com/animal.jpg';
    expect(wikimediaEnlargedUrl(url)).toBe(url);
  });

  it('preserves query strings and fragments when upgrading a thumbnail', () => {
    expect(wikimediaEnlargedUrl(`${thumbnail}?download=1#photo`)).toBe(
      'https://upload.wikimedia.org/wikipedia/commons/thumb/0/00/Axolotl_ganz.jpg/1280px-Axolotl_ganz.jpg?download=1#photo',
    );
  });
});

describe('sameName', () => {
  it('matches captions that only repeat a name', () => {
    expect(sameName(' giant huntsman Spider ', 'Giant Huntsman spider')).toBe(true);
    expect(sameName('Heteropoda maxima', 'Giant Huntsman spider', 'Heteropoda maxima')).toBe(true);
  });

  it('keeps real captions', () => {
    expect(sameName('Female with egg sac', 'Giant Huntsman spider')).toBe(false);
    expect(sameName('', 'Giant Huntsman spider')).toBe(false);
    expect(sameName(null, null)).toBe(false);
  });
});
