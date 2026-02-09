
/**
 * Application constants and configuration
 */

export const API_CONFIG = {
  BASE_URL: import.meta.env.VITE_API_URL || '',
  TIMEOUT: 30000, // 30 seconds
} as const;

export const PDF_CONFIG = {
  MAX_FILE_SIZE: 10 * 1024 * 1024, // 10MB
  ALLOWED_TYPES: ['application/pdf'],
  WORKER_SRC: new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString(),
} as const;

export const UI_CONFIG = {
  JUMP_INDICATOR_DURATION: 3000, // 3 seconds
  MAX_SNIPPET_LENGTH: 150,
  MAX_SELECTION_PREVIEW: 50,
  MIN_CONFIDENCE_THRESHOLD: 0.1,
  DEFAULT_TOP_RESULTS: 10,
} as const;

export const MESSAGES = {
  NO_PDF: 'Please upload a PDF first',
  INVALID_PDF: 'Please select a valid PDF file',
  UPLOAD_SUCCESS: 'PDF uploaded successfully',
  NO_HIGHLIGHTS: 'No highlights yet. Select text in the PDF and click "Create Highlight".',
  NO_RESULTS: 'No related text found.',
  NO_ACTIVE_SEARCH: 'Click "Find Related" on a highlight to search.',
  SEARCHING: 'Searching for related text...',
  LOADING_PDF: 'Loading PDF...',
  ERROR_FINDING_RELATED: 'Error finding related text. Please try again.',
} as const;

export const ARIA_LABELS = {
  REMOVE_HIGHLIGHT: 'Remove highlight',
  UPLOAD_PDF: 'Upload PDF file',
  PREVIOUS_PAGE: 'Go to previous page',
  NEXT_PAGE: 'Go to next page',
  CREATE_HIGHLIGHT: 'Create highlight from selected text',
  FIND_RELATED: 'Find related text',
  JUMP_TO_LOCATION: 'Jump to location in PDF',
} as const;
