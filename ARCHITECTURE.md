# NiyamVani Architecture

This document describes the existing implementation of NiyamVani (`fssai-fbo-2026` v2026.04.1) without describing unbuilt future features.

---

## 1. High-Level Data Flow

```text
User (Voice / Text / PDF / Image / Manual Edit)
        │
        ├──► POST /api/turn ──────► Gemini adapter (src/lib/gemini.ts)
        │                           └─► on failure/no key: extractFactsLocally()
        │
        ├──► POST /api/document ──► Gemini Vision/OCR (src/lib/gemini.ts)
        │                           └─► on failure/no key: offline text + docType.ts
        │
        └──► Business Details UI ─► Direct manual_edit candidate
                    │
                    ▼
        factPipeline.ts (mergeFactsIntoProfile)
          • Validates types & canonicalizes enum casing
          • Separates owner_name / business_name / legal_entity_name
          • Enforces precedence & holds low-confidence facts (< 0.72)
          • Detects doc-vs-doc, doc-vs-chat & doc-vs-confirmed conflicts
          • Emits audit events & profile update summary
                    │
                    ▼
        ruleEngine.ts (evaluatePack)
          Step 1: Pathway resolution (central → state → basic → null)
          Step 2: Requirement evaluation (uses read-only evalFacts.resolved_pathway)
          Step 3: Document checklist evaluation (aligned with Step 2)
          Step 4: Escalation rules (ESC-01 .. ESC-04)
          Step 5: Smart next-question selection & readiness score
                    │
                    ▼
        Outputs: Rules Matrix ("Why this applies" DecisionTrace)
                 Documents Checklist & Conflict Resolution UI
                 Official Source Drawer (versioning & verification status)
                 Practice Application Form (non-official mock draft)
                 Decision Pack JSON Export (with superseded snapshot)
                 Browser localStorage persistence (non-document metadata only)
```

---

## 2. Directory Layout

```text
niyamvani/
├── public/images/                 # Editorial & sample-document UI assets (4 JPEGs)
├── scripts/
│   ├── run-eval.ts                # CLI runner for honest 5-suite eval (`npm run eval` / `--live`)
│   ├── test-profile-regression.ts # 14 conversational profile & persistence regression tests
│   └── test-regulatory-engine.ts  # 24 regulatory, trace, provenance, conflict & diff tests
└── src/
    ├── app/
    │   ├── api/
    │   │   ├── document/route.ts  # Multipart-free JSON base64/text upload handler (400/413/415/429)
    │   │   ├── status/route.ts    # Returns { geminiConfigured, model } (never exposes secret)
    │   │   └── turn/route.ts      # Bounded-context conversational extraction endpoint
    │   ├── globals.css
    │   ├── layout.tsx             # Font pairing: Lora, DM Sans, JetBrains Mono
    │   └── page.tsx
    ├── components/
    │   ├── AppSidebar.tsx
    │   ├── CaseSummaryRail.tsx    # Recommended licence, readiness bar, genuine diff card
    │   ├── ComplianceViews.tsx    # Rules matrix, DecisionTrace phases, Documents, Form, Details, Escalations
    │   ├── DraftAndEscalationModal.tsx
    │   ├── ErrorBoundary.tsx
    │   ├── EvalModal.tsx
    │   ├── IntakeView.tsx         # Conversational Help Desk & mic/upload controls
    │   ├── NiyamVaniApp.tsx       # Authoritative client state & localStorage hydration
    │   ├── SourceDrawer.tsx       # Version/verification/clause inspector
    │   └── TopBar.tsx
    ├── data/packs/
    │   ├── fssai-2026.04.ts       # FSSAI 2026 pack (facts, pathways, rules, docs, escalations, sources)
    │   ├── index.ts               # Registry & custom pack Zod validator
    │   └── udyam-stub.ts          # Secondary reference pack verifying engine portability
    ├── engine/
    │   └── ruleEngine.ts          # Pure tri-valued AST evaluator, DecisionTrace, citations, export
    ├── lib/
    │   ├── config.ts              # Confidence thresholds, payload/MIME allowlists, rate limits
    │   ├── docType.ts             # Pure heuristic doc-type detection (client/server safe)
    │   ├── evalSuite.ts           # Honest offline/live eval definitions (no fake baselines)
    │   ├── factPipeline.ts        # Controlled fact merge, validation & conflict detection
    │   ├── gemini.ts              # @google/genai wrapper with structured JSON & fallback
    │   ├── hinglishExtractor.ts   # Deterministic Roman Hinglish/English fallback parser
    │   ├── persistence.ts         # Safe localStorage serialization (no secrets/binaries)
    │   ├── rateLimit.ts           # Fixed-window in-memory IP rate limiter
    │   └── utils.ts
    └── types/
        └── pack.ts                # JourneyPackSchema, DecisionTrace, FactConflict, SourceClause
```

---

## 3. Key Architectural Decisions

### Decoupled `JourneyPack` & Tri-Valued Rule Engine
- `evaluateCondition()` returns `true | false | "unknown"`. Missing, ambiguous, or low-confidence (`needsConfirmation: true`) facts propagate `"unknown"` so eligibility is never guessed silently.
- Zero FSSAI constants live in `src/engine/ruleEngine.ts`. Packs validate against `JourneyPackSchema` (`zod`).

### Read-Only `resolved_pathway` Derivation (No Circularity)
- Step 1 resolves `determinedPathway` strictly before Step 2 (`requirements`) and Step 3 (`documents`).
- `evalFacts.resolved_pathway` is constructed solely inside `evaluatePack()` with `provenance: "system_derived"`—never mutating caller `facts` or leaking into `verifiedBusinessFacts` export.
- In `DecisionTrace.evaluatedFacts`, derived `resolved_pathway` reports `verificationStatus: "SYSTEM_DERIVED"` (or `"NEEDS_CLARIFICATION"` when provisional Form A), never `"USER_CONFIRMED"`.

### Phase-Separated `DecisionTrace`
- Each requirement evaluates `applicability`, `conditionalTrigger` (`"Licence pathway review"`), and `satisfaction` (`"Compliance"`) using separate `TraceCollector` instances.
- Already-decided phases (`true` or `false`) suppress non-determining `unknown` branches so mutually exclusive assertions (e.g., `field = true` and `field ≠ true`) never appear together as unresolved noise.
- Human-readable predicate formatting prevents known values from being described as `"is unanswered"`.

### Licence-Change Diff Suppression
- `computePathwayDiff()` normalizes `prevEval.determinedPathway?.id ?? null` and `nextEval.determinedPathway?.id ?? null` and returns `null` whenever they are equal, preventing false `Unresolved → Unresolved` or unchanged licence notifications.
- `CaseSummaryRail`, `IntakeView`, and `NiyamVaniApp` additionally guard against stale persisted diffs where `fromPathwayId === toPathwayId`.

### Fact Precedence & Conflict Detection
- Merging in `src/lib/factPipeline.ts` preserves higher-priority confirmed facts and detects conflicts across:
  1. Document vs document
  2. Document vs conversation
  3. Document vs manually confirmed profile
  4. Lower-priority extraction vs confirmed fact
- Every conflict preserves both values, source references, evidence quotes, confidences, timestamps, and verification statuses, offering three explicit UI actions: **Keep existing**, **Accept new**, and **Request clarification**.

### Source Versioning & Citation Guardrail
- `SourceClause` tracks `documentNumber`, `authorityTier`, `sectionOrClause`, `publicationDate`, `effectiveDate`, `supersededDate`, `lastVerifiedDate`, `versionStatus`, `verificationStatus`, `supersedes`, and `supersededBy`.
- `sanitizeCitations()` and the Gemini `sourceCatalog` exclude `versionStatus === "superseded"` sources so legacy ₹12 lakh / ₹20 crore thresholds are never cited as active law.
- Decision Pack JSON exports retain active sources, `unverifiedOrReviewSources`, and `supersededSourcesSnapshot`.

### Security & Prototype Storage Boundaries
- API routes enforce `zod` schema validation, 8 MB decoded payload caps (`413`), strict MIME allowlists (`415`), per-IP rate limits (`429`), and sanitized error messages.
- `GEMINI_API_KEY` stays server-side only; `/api/status` exposes only a boolean flag and model name.
- `localStorage` stores non-document case state only—raw uploaded binaries and API keys are never persisted. It is a single-browser hackathon prototype mechanism, not a production database or auth system.
