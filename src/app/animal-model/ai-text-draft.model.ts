export interface AiTextDraftRequest {
  name?: string;
  commonName?: string;
  scientificName?: string;
  taxonomicClass?: string;
}

export interface AiTextDraftSource {
  title: string;
  url: string;
}

export interface AiTextDraft {
  profile: string | null;
  funFact: string | null;
  commonName: string | null;
  scientificName: string | null;
  sources: AiTextDraftSource[] | null;
  noGoodSources: boolean;
  message: string | null;
  warnings: string[] | null;
}
