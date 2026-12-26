import type {
  AiTextDraft,
  AiTextDraftRequest,
  AiTextDraftSource,
} from '../animal-model/ai-text-draft.model';
import { composeProfile, splitProfile } from '../shared/profile';

export type AiDraftNameField = 'commonName' | 'scientificName';
type AiDraftGameFactField = 'dangerLevel' | 'activityPattern' | 'skittishness' | 'handlingOk';

export interface AiDraftNameSuggestion {
  field: AiDraftNameField;
  value: string;
}

export interface SafeAiDraftSource extends AiTextDraftSource {
  host: string;
}

export interface AiDraftCurrentValues {
  commonName: string | null;
  scientificName: string | null;
  dangerLevel: string | null;
  activityPattern: string | null;
  skittishness: string | null;
  handlingOk: string | null;
}

export interface AiDraftApplication {
  profile: string;
  names: Partial<Record<AiDraftNameField, string>>;
  gameFacts: Partial<Record<AiDraftGameFactField, string>>;
  nameSuggestions: AiDraftNameSuggestion[];
}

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

export function hasExistingDraftProfile(value: string | null | undefined): boolean {
  const parts = splitProfile(value);
  return !!(parts.text || parts.funFact);
}

export function buildAiDraftApplication(
  draft: AiTextDraft,
  current: AiDraftCurrentValues,
): AiDraftApplication {
  const names: Partial<Record<AiDraftNameField, string>> = {};
  const nameSuggestions: AiDraftNameSuggestion[] = [];

  for (const field of ['commonName', 'scientificName'] as const) {
    const suggestion = draft[field]?.trim();
    if (!suggestion) continue;

    const currentValue = (current[field] ?? '').trim();
    if (!currentValue) names[field] = suggestion;
    else if (normalizeDraftName(currentValue) !== normalizeDraftName(suggestion)) {
      nameSuggestions.push({ field, value: suggestion });
    }
  }

  const gameFacts: AiDraftApplication['gameFacts'] = {};
  const suggestedFacts = {
    dangerLevel: draft.dangerLevel,
    activityPattern: draft.activityPattern,
    skittishness: draft.skittishness,
    handlingOk: draft.handlingOk === null ? null : String(draft.handlingOk),
  };
  for (const field of ['dangerLevel', 'activityPattern', 'skittishness', 'handlingOk'] as const) {
    const suggestion = suggestedFacts[field];
    if (suggestion !== null && !(current[field] ?? '').trim()) {
      gameFacts[field] = suggestion;
    }
  }

  return {
    profile: composeProfile(draft.profile, draft.funFact),
    names,
    gameFacts,
    nameSuggestions,
  };
}

export function safeAiDraftSources(sources: readonly AiTextDraftSource[]): SafeAiDraftSource[] {
  return sources.flatMap((source) => {
    try {
      const url = new URL(source.url);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return [];
      return [{ ...source, url: url.href, host: url.host }];
    } catch {
      return [];
    }
  });
}
