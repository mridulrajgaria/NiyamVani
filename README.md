# NiyamVani — Voice-First Regulatory Navigator for Indian MSMEs

Built for **EY Techathon 7.0 — Problem Statement 3 (Challenge III: AI for every business)**.

NiyamVani helps Indian MSMEs turn unstructured **English, Hindi, or Roman Hinglish speech/text** and **supporting documents** into a transparent, evidence-backed regulatory readiness assessment—without letting an LLM guess legal eligibility.

> **Disclaimer:** NiyamVani provides regulatory navigation and mock readiness worksheets only. It does **not** submit real government applications, issue official approvals, or provide binding legal advice.

---

## Problem Statement & What NiyamVani Solves

Small food business owners in India often struggle to navigate changing licensing rules across scattered PDFs, forms, and portals—especially when mixing Hindi and English or relying on informal advice that still cites superseded limits.

NiyamVani separates **language understanding** from **regulatory decision-making**:
1. **Multimodal intake (Gemini + offline fallback):** Extracts structured business facts from text, voice, PDFs (including scanned multi-page PDFs), and images.
2. **Controlled fact merging & conflict detection:** Maintains separate identity fields (`owner_name`, `business_name`, `legal_entity_name`), tracks provenance and verification status, holds low-confidence extractions for clarification, and flags conflicts across document-vs-document and document-vs-user sources without silently overwriting confirmed data.
3. **Deterministic tri-valued rule engine (`true | false | "unknown"`):** Evaluates licensing pathways, requirements, document checklists, and escalations strictly in code (`src/engine/ruleEngine.ts`). Missing or uncertain facts remain `unknown` rather than being guessed as `false`.
4. **Explainable `DecisionTrace` & official source traceability:** Every pathway and requirement records evaluated facts, verification statuses (`USER_CONFIRMED`, `DOCUMENT_SUPPORTED`, `EXTRACTED`, `SYSTEM_DERIVED`, `NEEDS_CLARIFICATION`, `MISSING`), phase-separated conditions (`Applicability`, `Licence pathway review`, `Compliance`), and versioned source metadata (`VERIFIED`, `PARTIAL`, `LEGAL_REVIEW_REQUIRED`, `UNVERIFIED`, `superseded`).
5. **Readiness outputs & safe escalation:** Produces a watermarked **Practice Application Form** (Form A / Form B), a **Decision Pack JSON** export (preserving conflicts, audit history, unverified-source lists, and superseded historical snapshots), or an **Authority Escalation Packet** when classification or approval requests exceed system authority.

---

## Flagship Service Guide: FSSAI 2026 Amendment (`fssai-fbo-2026` v2026.04.1)

Grounded in the **Food Safety and Standards (Licensing and Registration of Food Businesses) Amendment Regulations, 2026** (Gazette Notification 10 Mar 2026; FSSAI Order `F. No. RCD-01002/1/2021-Regulatory-FSSAI-Part(1)`, 13 Mar 2026; effective **1 Apr 2026**):

- **Basic Registration (Form A):** Single-state petty FBOs with annual turnover **≤ ₹1.5 Cr** *(superseding legacy ₹12 lakh)* and within petty capacity limits, with no mandatory Central License triggers.
- **State License (Form B):** Single-state operations with annual turnover **> ₹1.5 Cr up to ₹50 Cr** *(superseding legacy ₹20 Cr)*, or manufacturing capacity **> 100 kg/L per day**.
- **Central License (Form B):** Annual turnover **> ₹50 Cr**, **or** mandatory categories irrespective of turnover (importers/exporters, multi-state operations, central govt premises, and e-commerce/ONDC platform operators facilitating food transactions).
- **Perpetual Validity** (w.e.f. 1 Apr 2026, subject to periodic fees and compliance obligations).

### Key Regulatory Distinctions Implemented
- **Marketplace seller vs platform operator:** Third-party marketplace sellers are evaluated on their own business activity and scale (not automatically assigned Central License solely due to interstate buyers), triggering `ESC-03` jurisdiction review where out-of-state warehousing or role ambiguity may apply. Platform operators, own e-commerce platforms, and ONDC Buyer/Seller Apps require Central License without redundant `ESC-03` warnings.
- **Form A vs Form B FSMS scope (`FSS-07` & `doc_fsms_plan`):** Documented FSMS Plan applies to Form B pathways (State/Central), not Form A Basic Registration marketplace sellers (Form A uses Schedule 4 Part I basic hygiene self-declaration).
- **Conditional water testing (`FSS-03`, `FSS-03B`, `doc_water_report`):** Not universally demanded for every restaurant or cloud kitchen; aligned with the resolved Form A/Form B pathway and packaged drinking/mineral/carbonated water triggers. `SRC_WATER_TEST` and `SRC_PDW_SCHEME_2026` (`F. No. RCD-15001/19/2025-Regulatory-FSSAI`, eff. 1 Jan 2026) remain explicitly marked `PARTIAL`.
- **Hot-swappable `JourneyPack`:** `src/engine/ruleEngine.ts` contains no FSSAI-specific logic. An included Udyam MSME stub pack (`src/data/packs/udyam-stub.ts`) and **Load Another Guide** JSON uploader demonstrate schema portability.

---

## System Architecture

See [ARCHITECTURE.md](ARCHITECTURE.md) for full details and data flow.

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide icons, `Lora` + `DM Sans` + `JetBrains Mono` typography.
- **API Routes:**
  - `POST /api/turn` — Voice/text intake, bounded recent context (`MAX_CONTEXT_TURNS = 6`), Gemini extraction with deterministic local fallback, server-side rate limiting and MIME/size guards (`400`/`413`/`415`/`429`).
  - `POST /api/document` — PDF/image/text extraction, content-based document-type classification (`docType.ts`), Gemini vision/OCR with offline fallback.
  - `GET /api/status` — Reports whether `GEMINI_API_KEY` is configured and which model is active (never exposes secrets).
- **Core Engine & State:**
  - `src/engine/ruleEngine.ts` — Pure tri-valued condition evaluator, pathway resolver, phase-separated `DecisionTrace` builder (`SYSTEM_DERIVED` provenance for derived `resolved_pathway`), citation sanitizer, `computePathwayDiff()`, and Decision Pack exporter.
  - `src/lib/factPipeline.ts` — Priority-based fact merging, validation, canonical enum matching, and doc-vs-doc / doc-vs-user conflict detection.
  - `src/lib/persistence.ts` — Prototype browser `localStorage` persistence for non-document case data (API keys and raw document binaries are never stored).

---

## Setup & Installation

### Prerequisites
- Node.js 20+ (verified with Node v24.16.0)
- npm 10+

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```
Set your key (optional — without it, NiyamVani runs in deterministic offline fallback mode):
```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
```

### 3. Run the application
```bash
# Development server
npm run dev

# Production build & start
npm run build
npm run start
```
Open `http://localhost:3000`.

---

## Automated Testing & Verification

```bash
npm run test:regulatory   # 24 tests: citations, versioning, conflicts, water/PDW, e-commerce, FSMS, DecisionTrace, SYSTEM_DERIVED, pathway diffs
npm run test:profile      # 14 tests: 7-turn profile extraction, identity separation, turnover updates, persistence, conflict preservation
npm run eval              # Offline honest eval suite (Rule Engine 8/8, Local Extraction 12/12, Doc Offline 3/3; Live/Voice marked UNAVAILABLE)
npm run eval:live         # Optional live Gemini benchmark (requires GEMINI_API_KEY; incurs API usage)
npm run typecheck         # TypeScript strict check (tsc --noEmit)
npm run build             # Next.js production build
```

---

## Document Verification Workflow

1. Upload a PDF, image, or text document in **Documents** (or click one of the two included sample images in `public/images/`).
2. `/api/document` enforces allowlisted MIME types (`application/pdf`, `image/jpeg`, `image/png`, `image/webp`, `text/plain`, `text/csv`) and an 8 MB payload limit.
3. Extracted facts preserve evidence quotes and confidence scores. Uploading a file never automatically marks it verified (`mapped_unverified` / `needs_confirmation` until explicitly confirmed).
4. Conflicts against existing documents or confirmed user facts preserve **both** values, sources, quotes, confidences, and timestamps, with three explicit resolution actions: **Keep existing**, **Accept new**, and **Request clarification**.

---

## Known Limitations & Legal Verification Status

- **Unverified / partial sources:** 11+ regulatory sources in `fssai-2026.04.ts` remain `PARTIAL`, `LEGAL_REVIEW_REQUIRED`, or `UNVERIFIED` pending direct inspection of full official PDF texts (including `SRC_WATER_TEST`, `SRC_PDW_SCHEME_2026`, `SRC_ONDC_2026`, `SRC_ECOMMERCE`, `SRC_AYURVEDA_AAHARA_2022`, `SRC_NUTRA_2016`, `SRC_PROPRIETARY`, `SRC_SCHEDULE_3_FEES`, `SRC_CGWA_FSO`, `SRC_NOC_PREMISES`, and `SRC_UNIVERSAL_DOCS`). Portal links use root domains (`fssai.gov.in`, `foscos.fssai.gov.in`) rather than unverified deep PDF URLs.
- **Deferred rule alignment:** `REQ_FORM_IX` (`FSS-06`), `doc_form_ix`, `doc_blueprint`, and `doc_machinery_list` still reference `interstate_ecommerce: true` without the `ecommerce_role` check applied to `FSS-07` / `doc_fsms_plan`.
- **Sector-specific limits:** Dairy, meat, edible oil, and packaged water capacity ceilings and state-specific rules (e.g., reported Uttar Pradesh BIS directive for packaged drinking water) are not enforced as hard blockers without verified state-order PDFs.
- **Offline fallback & voice:** Local regex extraction targets Roman Hinglish/English only; Devanagari, regional languages, and image/PDF OCR require live Gemini. Browser microphone `audio/webm` and noisy Hinglish ASR benchmarks remain unverified.
- **Transient API resilience:** Gemini `503` spikes currently fall back cleanly to local mode with an explicit warning banner; automatic exponential retry/backoff is not yet implemented.
- **Persistence:** `localStorage` is a hackathon prototype mechanism—not multi-user production storage. There is no authentication or backend database.
- **Minor UI/asset notes:** `/favicon.ico` returns `404`; some form controls trigger an informational DevTools notice for missing `id`/`name` attributes.

---


## Version History

This repository starts with an honest baseline commit of the iteratively developed project snapshot (no backdated or manufactured commits). See [CHANGELOG.md](CHANGELOG.md) for documented development milestones.
