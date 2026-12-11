import type { AiTextDraftRequest } from '../animal-model/ai-text-draft.model';

export interface AiDraftNameFields {
  commonName?: string | null;
  scientificName?: string | null;
  taxonomicClass?: string | null;
}

export function titleFromWikipediaLinkOrName(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!trimmed.toLowerCase().includes('wikipedia.org')) return trimmed;

  try {
    const url = new URL(trimmed);
    const hostname = url.hostname.toLowerCase();
    if (hostname !== 'wikipedia.org' && !hostname.endsWith('.wikipedia.org')) return null;
    const wikiIndex = url.pathname.toLowerCase().lastIndexOf('/wiki/');
    if (wikiIndex < 0) return null;
    const wikiPath = url.pathname.slice(wikiIndex + 6);
    const lastSegment = wikiPath.split('/').filter(Boolean).at(-1) ?? '';
    return decodeURIComponent(lastSegment).replaceAll('_', ' ').trim() || null;
  } catch {
    return null;
  }
}

export function buildAiTextDraftRequest(
  lookupName: string,
  fields: AiDraftNameFields,
): AiTextDraftRequest {
  const name = titleFromWikipediaLinkOrName(lookupName);
  const commonName = fields.commonName?.trim();
  const scientificName = fields.scientificName?.trim();
  const taxonomicClass = fields.taxonomicClass?.trim();
  return {
    ...(name ? { name } : {}),
    ...(commonName ? { commonName } : {}),
    ...(scientificName ? { scientificName } : {}),
    ...(taxonomicClass ? { taxonomicClass } : {}),
  };
}

export function normalizeDraftName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}
