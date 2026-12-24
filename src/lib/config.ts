/**
 * Centralized Phase 1 runtime thresholds & API guard limits.
 */
export const FACT_CONFIDENCE_THRESHOLD = 0.72;
export const DOC_TYPE_CONFIDENCE_THRESHOLD = 0.7;
export const MAX_CONTEXT_TURNS = 6;

// Server-side API payload & MIME allowlists
export const MAX_REQUEST_BYTES = 8 * 1024 * 1024; // 8 MB decoded payload cap
export const MAX_BASE64_LENGTH = Math.ceil((MAX_REQUEST_BYTES * 4) / 3) + 256;

export const ALLOWED_AUDIO_MIMES = new Set([
  "audio/webm",
  "audio/webm;codecs=opus",
  "audio/ogg",
  "audio/ogg;codecs=opus",
  "audio/mp3",
  "audio/mpeg",
  "audio/wav",
  "audio/x-wav",
  "audio/mp4",
  "audio/m4a",
  "audio/aac",
]);

export const ALLOWED_DOC_MIMES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "text/plain",
  "text/csv",
]);

// Rate limit defaults (fixed window per client IP)
export const RATE_LIMIT_WINDOW_MS = 60_000;
export const TURN_RATE_LIMIT_MAX = 30;
export const DOC_RATE_LIMIT_MAX = 20;

// Approximate token pricing (USD per 1M tokens) used ONLY for non-binding cost estimates.
// Gemini 3.5 Flash-Lite rates are not formally fetched at runtime; adjust here if billing changes.
export const USD_TO_INR_ESTIMATE = 85;
export const ESTIMATED_PRICING_USD_PER_M = {
  textInput: 0.1,
  audioInput: 0.3,
  output: 0.4,
};
export const COST_ESTIMATE_NOTE =
  "Approximate estimate based on conservative Flash-Lite USD/1M token assumptions (USD→INR ≈ 85). Check Google AI Studio billing for exact charges.";
