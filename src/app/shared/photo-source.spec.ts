import { photoSource } from './photo-source';

const original = 'https://upload.wikimedia.org/wikipedia/commons/e/ef/Condylura.jpg';
const media = {
  src: '/media/3f/photo-960.webp',
  srcset: '/media/3f/photo-480.webp 480w, /media/3f/photo-960.webp 960w',
  width: 960,
  height: 640,
};

describe('photoSource', () => {
  it('uses relative self-hosted media exactly as returned', () => {
    expect(photoSource(original, media)).toEqual({ ...media, selfHosted: true });
  });

  it('uses absolute self-hosted media exactly as returned', () => {
    const absolute = {
      src: 'https://photos.example.com/3f/photo-960.webp',
      srcset:
        'https://photos.example.com/3f/photo-480.webp 480w, https://photos.example.com/3f/photo-960.webp 960w',
      width: 960,
      height: 640,
    };
    expect(photoSource(original, absolute)).toEqual({ ...absolute, selfHosted: true });
  });

  it('uses four Wikimedia thumbnail widths and never includes the original', () => {
    const source = photoSource(original, null)!;
    expect(source).toEqual({
      src: original,
      srcset:
        'https://upload.wikimedia.org/wikipedia/commons/thumb/e/ef/Condylura.jpg/250px-Condylura.jpg 250w, ' +
        'https://upload.wikimedia.org/wikipedia/commons/thumb/e/ef/Condylura.jpg/500px-Condylura.jpg 500w, ' +
        'https://upload.wikimedia.org/wikipedia/commons/thumb/e/ef/Condylura.jpg/960px-Condylura.jpg 960w, ' +
        'https://upload.wikimedia.org/wikipedia/commons/thumb/e/ef/Condylura.jpg/1280px-Condylura.jpg 1280w',
      width: null,
      height: null,
      selfHosted: false,
    });
    expect(source.srcset).not.toContain(original);
  });

  it('keeps query-suffixed Wikimedia originals while building thumbnail candidates', () => {
    const originalWithQuery = `${original}?utm_source=api&thumbnail_unscaled`;
    const source = photoSource(originalWithQuery, null)!;

    expect(source.src).toBe(originalWithQuery);
    expect(source.srcset).toContain(
      'https://upload.wikimedia.org/wikipedia/commons/thumb/e/ef/Condylura.jpg/1280px-Condylura.jpg 1280w',
    );
  });

  it('keeps the existing sized-thumb candidates for Wikimedia thumb links', () => {
    const thumb =
      'https://upload.wikimedia.org/wikipedia/commons/thumb/0/00/Axolotl_ganz.jpg/500px-Axolotl_ganz.jpg';
    expect(photoSource(thumb, null)?.srcset).toBe(
      `${thumb.slice(0, thumb.lastIndexOf('/') + 1)}250px-Axolotl_ganz.jpg 250w, ` +
        `${thumb} 500w`,
    );
  });

  it('returns only the trimmed source for non-Wikimedia links', () => {
    expect(photoSource('  https://photos.example.com/photo.jpg  ', null)).toEqual({
      src: 'https://photos.example.com/photo.jpg',
      srcset: null,
      width: null,
      height: null,
      selfHosted: false,
    });
  });

  it('returns null for empty or whitespace-only links', () => {
    expect(photoSource('', media)).toBeNull();
    expect(photoSource('  ', null)).toBeNull();
    expect(photoSource(null, null)).toBeNull();
  });
});
