import { describe, expect, it } from 'vitest';
import { LOW_RESOLUTION_WIDTH, photoKeys } from './photo-identity';

describe('photoKeys', () => {
  it('matches upload originals and width-specific Commons thumbnails', () => {
    const original = 'https://upload.wikimedia.org/wikipedia/commons/a/ab/File.jpg';
    const thumbnail =
      'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/File.jpg/414px-File.jpg';

    expect(photoKeys(original)).toEqual(photoKeys(thumbnail));
  });

  it('matches upload and thumb hosts for a Commons file', () => {
    const original = 'https://upload.wikimedia.org/wikipedia/commons/a/ab/File.jpg';
    const thumbnail =
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/File.jpg/800px-File.jpg';

    expect(photoKeys(original)).toEqual(photoKeys(thumbnail));
  });

  it('treats underscores, spaces, percent encoding, and the first letter case as equal', () => {
    const underscored = 'https://upload.wikimedia.org/wikipedia/commons/a/ab/File_name.jpg';
    const spaced = 'https://upload.wikimedia.org/wikipedia/commons/a/ab/file%20name.jpg';

    expect(photoKeys(underscored)).toEqual(photoKeys(spaced));
  });

  it('keeps language editions distinct from Commons', () => {
    const english = 'https://upload.wikimedia.org/wikipedia/en/a/ab/File.jpg';
    const french = 'https://upload.wikimedia.org/wikipedia/fr/a/ab/File.jpg';
    const commons = 'https://upload.wikimedia.org/wikipedia/commons/a/ab/File.jpg';
    const englishFilePage = 'https://en.wikipedia.org/wiki/File:File_name.jpg';
    const commonsFilePage = 'https://commons.wikimedia.org/wiki/File:File%20name.jpg';

    expect(photoKeys(english)).toEqual(new Set(['wikipedia-en:file.jpg']));
    expect(photoKeys(english)).not.toEqual(photoKeys(french));
    expect(photoKeys(english)).not.toEqual(photoKeys(commons));
    expect(photoKeys(englishFilePage)).toEqual(
      photoKeys(english.replace('File.jpg', 'File_name.jpg')),
    );
    expect(photoKeys(commonsFilePage)).toEqual(
      photoKeys('https://upload.wikimedia.org/wikipedia/commons/a/ab/file_name.jpg'),
    );
    expect(photoKeys('https://www.commons.wikimedia.org/wiki/File:File_name.jpg')).toEqual(
      photoKeys(commonsFilePage),
    );
  });

  it('matches Commons and Wikipedia index.php file pages to the same upload', () => {
    const commonsIndex =
      'https://commons.wikimedia.org/w/index.php?title=File:Okapi.jpg&action=history';
    const englishIndex = 'https://en.wikipedia.org/w/index.php?title=File:File_name.jpg';

    expect(photoKeys(commonsIndex)).toEqual(
      photoKeys('https://upload.wikimedia.org/wikipedia/commons/a/ab/Okapi.jpg'),
    );
    expect(photoKeys(englishIndex)).toEqual(
      photoKeys('https://upload.wikimedia.org/wikipedia/en/a/ab/File_name.jpg'),
    );
  });

  it('uses a known Openverse id for references and resolved image URLs', () => {
    const id = '7f6d2fb2-1234-4a56-9876-123456789abc';

    expect(photoKeys('https://images.openverse.org/example.jpg', id)).toEqual(
      new Set([`openverse:${id}`]),
    );
    expect(photoKeys(`https://openverse.org/image/${id}`)).toEqual(new Set([`openverse:${id}`]));
    expect(photoKeys(`https://www.openverse.org/en/image/${id}`)).toEqual(
      new Set([`openverse:${id}`]),
    );
    expect(photoKeys(`https://api.openverse.org/image/${id}`)).not.toEqual(
      new Set([`openverse:${id}`]),
    );
    expect(photoKeys(`https://openverse.org.evil.com/image/${id}`)).not.toEqual(
      new Set([`openverse:${id}`]),
    );
    expect(photoKeys(`http://openverse.org/image/${id}`)).not.toEqual(new Set([`openverse:${id}`]));
    expect(photoKeys(`https://openverse.org:8443/image/${id}`)).not.toEqual(
      new Set([`openverse:${id}`]),
    );
    expect(photoKeys(`https://user:pass@openverse.org/image/${id}`)).not.toEqual(
      new Set([`openverse:${id}`]),
    );
    expect(photoKeys(`https://openverse.org/image/${id}#photo`)).not.toEqual(
      new Set([`openverse:${id}`]),
    );
  });

  it('recognizes the same iNaturalist photo across hosts and image sizes', () => {
    const square = 'https://inaturalist-open-data.s3.amazonaws.com/photos/456/square.jpg';
    const large = 'https://static.inaturalist.org/photos/456/large.jpg';
    const originalPng = 'https://static.inaturalist.org/photos/456/original.png';
    const medium = 'https://static.inaturalist.org/photos/456/medium.jpeg';

    expect(photoKeys(square)).toEqual(new Set(['inaturalist:456']));
    expect(photoKeys(square)).toEqual(photoKeys(large));
    expect(photoKeys(originalPng)).toEqual(photoKeys(medium));
    expect(photoKeys('https://static.inaturalist.org/photos/456/thumb.jpg')).toEqual(
      new Set(['url:https://static.inaturalist.org/photos/456/thumb.jpg']),
    );
  });

  it('matches Commons file pages regardless of the File prefix case', () => {
    expect(photoKeys('https://commons.wikimedia.org/wiki/file:Okapi.jpg')).toEqual(
      photoKeys('https://upload.wikimedia.org/wikipedia/commons/a/ab/Okapi.jpg'),
    );
  });

  it('normalizes tracking parameters for fallback URLs', () => {
    expect(photoKeys('https://example.com/photo.jpg?utm_source=one&size=large')).toEqual(
      photoKeys('https://example.com/photo.jpg?size=large'),
    );
  });

  it('ignores lookalike hosts and non-https photo URLs', () => {
    expect(photoKeys('https://en.wikipedia.org.evil.com/wiki/File:Okapi.jpg')).toEqual(
      new Set(['url:https://en.wikipedia.org.evil.com/wiki/File:Okapi.jpg']),
    );
    expect(
      photoKeys('https://upload.wikimedia.org.evil.com/wikipedia/commons/a/ab/Okapi.jpg'),
    ).toEqual(new Set(['url:https://upload.wikimedia.org.evil.com/wikipedia/commons/a/ab/Okapi.jpg']));
    expect(photoKeys('http://static.inaturalist.org/photos/456/large.jpg')).toEqual(
      new Set(['url:http://static.inaturalist.org/photos/456/large.jpg']),
    );
    expect(photoKeys('https://commons.wikimedia.org.evil.com/wiki/File:Okapi.jpg')).toEqual(
      new Set(['url:https://commons.wikimedia.org.evil.com/wiki/File:Okapi.jpg']),
    );
    expect(photoKeys('https://static.inaturalist.org.evil.com/photos/456/large.jpg')).toEqual(
      new Set(['url:https://static.inaturalist.org.evil.com/photos/456/large.jpg']),
    );
    expect(photoKeys('https://static.inaturalist.org:8443/photos/456/large.jpg')).toEqual(
      new Set(['url:https://static.inaturalist.org:8443/photos/456/large.jpg']),
    );
    expect(photoKeys('https://user:pass@static.inaturalist.org/photos/456/large.jpg')).toEqual(
      new Set(['url:https://user:pass@static.inaturalist.org/photos/456/large.jpg']),
    );
  });

  it('does not treat a Wikimedia path outside wikipedia as a Commons file', () => {
    expect(photoKeys('https://upload.wikimedia.org/math/a/ab/Okapi.jpg')).toEqual(
      new Set(['url:https://upload.wikimedia.org/math/a/ab/Okapi.jpg']),
    );
  });

  it('keeps a Commons file key when the file name has malformed percent encoding', () => {
    expect(photoKeys('https://commons.wikimedia.org/wiki/File:Okapi%ZZ.jpg')).toEqual(
      new Set(['commons:okapi%ZZ.jpg']),
    );
  });

  it('matches Wikimedia thumbnail widths when the project name is not a file key', () => {
    const small =
      'https://upload.wikimedia.org/wikipedia/simple/thumb/a/ab/File.jpg/500px-File.jpg';
    const large =
      'https://upload.wikimedia.org/wikipedia/simple/thumb/a/ab/File.jpg/800px-File.jpg';

    expect(photoKeys(small)).toEqual(photoKeys(large));
    expect(photoKeys(small)).toEqual(
      new Set([
        'url:https://upload.wikimedia.org/wikipedia/simple/thumb/a/ab/File.jpg/1280px-File.jpg',
      ]),
    );
  });
});

describe('LOW_RESOLUTION_WIDTH', () => {
  it('sets the warning threshold at 800 pixels', () => {
    expect(LOW_RESOLUTION_WIDTH).toBe(800);
  });
});
