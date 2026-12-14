const LOWERCASE_CONNECTORS = new Set([
  'and',
  'or',
  'of',
  'the',
  'de',
  'da',
  'das',
  'do',
  'dos',
  'del',
  'la',
  'le',
  'du',
  'von',
  'van',
  'y',
  'e',
  'on',
  'in',
  'at',
  'upon',
]);

export function normalizeEndemicRange(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  return value
    .trim()
    .split(/\s+/u)
    .map((word, wordIndex) =>
      word
        .split('-')
        .map((part, partIndex) => titleCasePart(part, wordIndex === 0 && partIndex === 0))
        .join('-'),
    )
    .join(' ');
}

function titleCasePart(value: string, isFirstPart: boolean): string {
  const core = value.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  if (!core) return value;

  const letters = core.match(/\p{L}/gu) ?? [];
  if (letters.length >= 2 && letters.every((letter) => letter === letter.toUpperCase())) return value;

  const normalized =
    !isFirstPart && LOWERCASE_CONNECTORS.has(core.toLowerCase())
      ? core.toLowerCase()
      : core.charAt(0).toUpperCase() + core.slice(1).toLowerCase();
  const start = value.indexOf(core);
  return `${value.slice(0, start)}${normalized}${value.slice(start + core.length)}`;
}
