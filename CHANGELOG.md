# Changelog

> **Transparency Note:** NiyamVani was developed iteratively in a local workspace before Git version control was initialized on **2026-12-24**. The repository therefore begins with a single honest baseline commit of the verified application snapshot—no commits were backdated or artificially split. The milestone summary below reflects the actual work completed across project phases (**2026-12-22 to 2026-12-24**).

## [Baseline — 2026-12-24] Verified EY Techathon 7.0 PS3 Snapshot (`fssai-fbo-2026` v2026.04.1)

### Initial Application & Visual Redesign
- Built Next.js 15 / React 19 / TypeScript / Tailwind CSS v4 application with decoupled `JourneyPack` schema (`fssai-2026.04.ts` and `udyam-stub.ts`), tri-valued deterministic rule engine, and Gemini multimodal adapter (`gemini-3.5-flash-lite` default).
- Applied editorial visual system (`Lora` + `DM Sans` + `JetBrains Mono`, warm sage-stone/cream/forest-teal palette), four generated visual assets in `public/images/`, and plain-language labels.

### Phase 1 — Reliability, API Validation & Honest Evaluation
- Fixed document-type classification/mapping (`src/lib/docType.ts`), telemetry separation (AI vs deterministic rule latency and document calls), explicit Gemini fallback warnings, and editable Business Details with immediate re-evaluation.
- Added server-side validation (`zod`), 8 MB payload limit (`413`), MIME allowlists (`415`), per-IP fixed-window rate limiting (`429`), React `ErrorBoundary`, and bounded conversation context (`MAX_CONTEXT_TURNS = 6`).
- Replaced simulated baseline metrics with honest 5-suite evaluation (`npm run eval` offline; `npm run eval:live` opt-in).

### Conversational Intelligence & Business Profile Engine
- Added structured `factPipeline.ts` with controlled merging, precedence, confidence gating (`0.72`), and canonical case-insensitive enum matching.
- Separated `owner_name`, `business_name`, `legal_entity_name`, and `city_name` (resolving business-name extraction regression).
- Added prototype browser `localStorage` persistence (`src/lib/persistence.ts`) excluding raw document binaries and secrets.
- Added 14-test regression suite (`npm run test:profile`).

### Phase 2B–2F — Regulatory Intelligence, Versioning & Evidence Engine
- Extended `SourceClause` with authority tiers, file numbers, clauses, dates, `versionStatus`, `verificationStatus`, and `supersedes`/`supersededBy` links.
- Added `SRC_LEGACY_12L_2011`, `SRC_LEGACY_20CR_2011`, `SRC_SCHEDULE_3_FEES`, `SRC_CGWA_FSO`, `SRC_ONDC_2026`, `SRC_AYURVEDA_AAHARA_2022`, and `SRC_NUTRA_2016`; corrected `Schedule 2, Annexure-2` references and three `SRC_NOC_PREMISES` links.
- Excluded `superseded` sources from `sanitizeCitations()` and live Gemini prompts; preserved `supersededSourcesSnapshot` and `unverifiedOrReviewSources` in Decision Pack exports.
- Fixed document-to-document conflict detection preserving both values, source refs, quotes, confidences, timestamps, and 3-way resolution (`Keep existing`, `Accept new`, `Request clarification`).
- Refactored water testing (`FSS-03`, `FSS-03B`) and e-commerce/ONDC roles (`ecommerce_role`, `ESC-03`).
- Added expandable **Why this applies** `DecisionTrace` UI and `SourceDrawer` metadata view.

### Phase 2G / 2G.1 — End-to-End Acceptance & Remediation
- Fixed offline fallback false-positive `ESC-02` trigger on `"CA Confirmation Certificate"` (`src/lib/hinglishExtractor.ts`).
- Aligned `FSS-07` (`REQ_FSMS`) and `doc_fsms_plan` with Form B triggers (not forcing Form B FSMS onto Form A marketplace sellers).
- Fixed `ESC-03` so explicitly identified platform/ONDC operators do not receive redundant seller-jurisdiction escalations.
- Added `SRC_PDW_SCHEME_2026` (`F. No. RCD-15001/19/2025-Regulatory-FSSAI`, eff. 2026-01-01, marked `PARTIAL`).
- Verified live document extraction on rotated 2-page scanned image-only PDF, blurry JPEG, deceptive filename (`rent_agreement.txt` → `doc_water_report`), matching/conflicting turnover files, and `.exe` HTTP `415` rejection.

### Phase 2 Browser Acceptance Fixes
- Separated `DecisionTrace` into explicit phases (`Applicability`, `Licence pathway review`, `Compliance`) with clear labels (`Direct requirement`, `Further review required`, `Needs check`), suppressing non-determining unknowns in already-decided phases and clarifying `is_unknown` wording.
- Aligned `FSS-03` and `doc_water_report` with read-only derived `resolved_pathway` (eliminating turnover-only Form A proxy error and Step 3 document `"unknown"` drop).
- Assigned `SYSTEM_DERIVED` provenance display for derived `resolved_pathway` (never `USER_CONFIRMED`).
- Suppressed false `Unresolved → Unresolved` / unchanged licence-change notifications in `computePathwayDiff()` and UI guards.
- Expanded `scripts/test-regulatory-engine.ts` to **24 passing tests** and verified stateful **A → B → C → Refresh** round-trip behavior in Chrome.
