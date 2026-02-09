// Type definitions for the PDF Highlighter application

export interface Highlight {
  id: number;
  text: string;
  page: number;
  timestamp: string;
  startOffset: number;
  endOffset: number;
}

export interface MatchResult {
  page_number: number;
  snippet: string;
  full_match: string;
  confidence: number;
  position: number;
}

export interface FindRelatedResponse {
  success: boolean;
  results: MatchResult[];
  total_matches: number;
}

export interface UploadResponse {
  success: boolean;
  pages: number;
  message: string;
}

export interface ErrorResponse {
  error: string;
  detail?: string;
}

export interface HealthResponse {
  status: string;
}

export interface ApiEndpoints {
  health: string;
  upload: string;
  find_related: string;
  docs: string;
}

export interface ApiInfo {
  name: string;
  version: string;
  status: string;
  endpoints: ApiEndpoints;
}
