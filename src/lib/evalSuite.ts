import { FSSAI_2026_PACK } from "@/data/packs/fssai-2026.04";
import { UDYAM_REFERENCE_PACK } from "@/data/packs/udyam-stub";
import { evaluatePack, sanitizeCitations } from "@/engine/ruleEngine";
import { detectDocTypeLocally } from "@/lib/docType";
import { extractFactsLocally } from "@/lib/hinglishExtractor";
import type { FactEntry, FactValue } from "@/types/pack";

export interface SuiteCaseResult {
  id: string;
  title: string;
  passed: boolean;
  expected: string;
  actual: string;
  latencyMs: number;
  failureReason?: string;
}

export interface EvalSuiteReport {
  id: "rule_engine" | "local_extraction" | "live_gemini_extraction" | "document_extraction" | "voice_interaction";
  title: string;
  status: "executed" | "unavailable";
  statusNote: string;
  total: number;
  passed: number;
  failed: number;
  accuracyPct: number | null;
  avgLatencyMs: number | null;
  estimatedCostInr: number | null;
  cases: SuiteCaseResult[];
}

export interface FullEvalReport {
  generatedAt: string;
  packId: string;
  packVersion: string;
  suites: EvalSuiteReport[];
  knownLimitations: string[];
}

function makeFacts(map: Record<string, FactValue>, extra?: Partial<FactEntry>): Record<string, FactEntry> {
  const now = new Date().toISOString();
  const out: Record<string, FactEntry> = {};
  for (const [k, v] of Object.entries(map)) {
    out[k] = {
      fieldId: k,
      value: v,
      provenance: "profile_seed",
      confidence: 1,
      timestamp: now,
      ...extra,
    };
  }
  return out;
}

/* ---------- 1. PURE RULE ENGINE SUITE (ZERO EXTRACTOR) ---------- */
function runRuleEngineSuite(): EvalSuiteReport {
  const pack = FSSAI_2026_PACK;
  const tests: {
    id: string;
    title: string;
    run: () => { ok: boolean; expected: string; actual: string; reason?: string };
  }[] = [
    {
      id: "RULE-01",
      title: "Apr 2026 Basic Reg boundary (₹1.5 Cr exact, single-state)",
      run: () => {
        const res = evaluatePack(
          pack,
          makeFacts({
            business_name: "Test Kitchen",
            kind_of_business: "home_kitchen",
            annual_turnover_inr: 15_000_000,
            multi_state_ops: false,
            interstate_ecommerce: false,
            import_export: false,
            central_govt_premises: false,
          })
        );
        const actual = res.determinedPathway?.id ?? "unresolved";
        return { ok: actual === "basic_registration", expected: "basic_registration", actual };
      },
    },
    {
      id: "RULE-02",
      title: "Apr 2026 State License just above ₹1.5 Cr (₹1.51 Cr)",
      run: () => {
        const res = evaluatePack(
          pack,
          makeFacts({
            business_name: "Test Bakery",
            kind_of_business: "restaurant_cloud",
            annual_turnover_inr: 15_100_000,
            multi_state_ops: false,
            interstate_ecommerce: false,
            import_export: false,
            central_govt_premises: false,
          })
        );
        const actual = res.determinedPathway?.id ?? "unresolved";
        return { ok: actual === "state_license", expected: "state_license", actual };
      },
    },
    {
      id: "RULE-03",
      title: "Central License on turnover > ₹50 Cr (₹55 Cr)",
      run: () => {
        const res = evaluatePack(
          pack,
          makeFacts({
            business_name: "Mega Foods",
            kind_of_business: "manufacturer",
            annual_turnover_inr: 550_000_000,
            multi_state_ops: false,
            interstate_ecommerce: false,
            import_export: false,
            central_govt_premises: false,
          })
        );
        const actual = res.determinedPathway?.id ?? "unresolved";
        return { ok: actual === "central_license", expected: "central_license", actual };
      },
    },
    {
      id: "RULE-04",
      title: "Low-confidence unconfirmed turnover held from deciding pathway",
      run: () => {
        const facts = makeFacts({
          business_name: "Uncertain Shop",
          kind_of_business: "home_kitchen",
          multi_state_ops: false,
          interstate_ecommerce: false,
          import_export: false,
          central_govt_premises: false,
        });
        facts.annual_turnover_inr = {
          fieldId: "annual_turnover_inr",
          value: 4_000_000,
          provenance: "voice_turn",
          confidence: 0.45,
          needsConfirmation: true,
          timestamp: new Date().toISOString(),
        };
        const res = evaluatePack(pack, facts);
        const actual = res.determinedPathway?.id ?? "unresolved";
        return {
          ok: actual === "unresolved" && res.lowConfidenceFacts.length === 1,
          expected: "unresolved (held)",
          actual,
          reason: actual !== "unresolved" ? "Low-confidence fact determined pathway" : undefined,
        };
      },
    },
    {
      id: "RULE-05",
      title: "Critical escalation blocks mock draft (proprietary herbal claims)",
      run: () => {
        const res = evaluatePack(
          pack,
          makeFacts({
            business_name: "Veda Bites",
            kind_of_business: "home_kitchen",
            annual_turnover_inr: 3_000_000,
            has_proprietary_or_herbal_claims: true,
            multi_state_ops: false,
            interstate_ecommerce: false,
            import_export: false,
            central_govt_premises: false,
          })
        );
        const ok = !res.canDraftMockSubmission && res.escalations.some((e) => e.def.code === "ESC-01" && e.triggered);
        return {
          ok,
          expected: "draft blocked + ESC-01",
          actual: `canDraft=${res.canDraftMockSubmission}`,
        };
      },
    },
    {
      id: "RULE-06",
      title: "Citation guardrail strips hallucinated source IDs",
      run: () => {
        const checked = sanitizeCitations(pack, ["SRC_AMEND_2026", "FAKE_CIRCULAR_99"]);
        const ok = checked.valid.length === 1 && checked.stripped.includes("FAKE_CIRCULAR_99");
        return { ok, expected: "1 valid, 1 stripped", actual: `${checked.valid.length} valid, ${checked.stripped.length} stripped` };
      },
    },
    {
      id: "RULE-07",
      title: "Custom/secondary JourneyPack (Udyam Micro classification)",
      run: () => {
        const res = evaluatePack(
          UDYAM_REFERENCE_PACK,
          makeFacts({
            business_name: "KisanTech",
            annual_turnover_inr: 30_000_000,
            investment_inr: 4_000_000,
            has_aadhaar: true,
          })
        );
        const actual = res.determinedPathway?.id ?? "unresolved";
        return { ok: actual === "udyam_micro", expected: "udyam_micro", actual };
      },
    },
    {
      id: "RULE-08",
      title: "Document uploaded without verification stays uploaded_unverified",
      run: () => {
        const res = evaluatePack(
          pack,
          makeFacts({ business_name: "Test Co" }),
          [
            {
              id: "d1",
              docTypeId: "doc_photo_id",
              verificationStatus: "mapped_unverified",
              fileName: "pan.pdf",
              mimeType: "application/pdf",
              uploadedAt: new Date().toISOString(),
              extractedSummary: "",
              extractedFields: {},
              conflictsDetected: [],
            },
          ]
        );
        const photoDoc = res.documents.find((d) => d.def.id === "doc_photo_id");
        const actual = photoDoc?.verificationStatus ?? "missing";
        return { ok: actual === "uploaded_unverified", expected: "uploaded_unverified", actual };
      },
    },
  ];

  const cases: SuiteCaseResult[] = tests.map((t) => {
    const start = performance.now();
    const out = t.run();
    return {
      id: t.id,
      title: t.title,
      passed: out.ok,
      expected: out.expected,
      actual: out.actual,
      latencyMs: Number((performance.now() - start).toFixed(2)),
      failureReason: out.ok ? undefined : out.reason ?? `Expected ${out.expected}, got ${out.actual}`,
    };
  });

  const passed = cases.filter((c) => c.passed).length;
  return {
    id: "rule_engine",
    title: "1. Rule Engine Unit Evaluation",
    status: "executed",
    statusNote: "Pure deterministic AST & safety-gate checks (zero LLM involvement).",
    total: cases.length,
    passed,
    failed: cases.length - passed,
    accuracyPct: Math.round((passed / cases.length) * 100),
    avgLatencyMs: Number((cases.reduce((s, c) => s + c.latencyMs, 0) / cases.length).toFixed(2)),
    estimatedCostInr: 0,
    cases,
  };
}

/* ---------- 2. LOCAL DETERMINISTIC EXTRACTION SUITE ---------- */
export const LOCAL_EXTRACTION_CASES = [
  {
    id: "LOC-01",
    title: "Apr 2026 Basic Reg (₹40L home snacks)",
    input: "Jaipur Rajasthan mein ghar se namkeen banate hain, turnover 40 lakh hai, sirf local city mein bechte hain aur premises owned hai.",
    seed: { business_name: "SwadGhar Snacks", import_export: false, central_govt_premises: false },
    expectedPathwayId: "basic_registration",
  },
  {
    id: "LOC-02",
    title: "Apr 2026 Basic Reg (₹95L single-state bakery)",
    input: "Pune Maharashtra mein bakery Pvt Ltd hai, saalana turnover 95 lakh, sirf Pune city supply, own premises.",
    seed: { business_name: "DesiCrust Bakery", import_export: false, central_govt_premises: false },
    expectedPathwayId: "basic_registration",
  },
  {
    id: "LOC-03",
    title: "State License (₹2.4 Cr single-state cloud kitchen)",
    input: "Turnover 2.4 crore hai, Maharashtra mein single state cloud kitchen chalate hain, rented shop.",
    seed: { business_name: "MasalaCraft", multi_state_ops: false, interstate_ecommerce: false, import_export: false, central_govt_premises: false },
    expectedPathwayId: "state_license",
  },
  {
    id: "LOC-04",
    title: "Central License (₹62 Cr manufacturer)",
    input: "Gujarat mein food manufacturing unit hai, turnover 62 crore hai, sirf Gujarat supply.",
    seed: { business_name: "Saurashtra Foods", multi_state_ops: false, interstate_ecommerce: false, import_export: false, central_govt_premises: false },
    expectedPathwayId: "central_license",
  },
  {
    id: "LOC-05",
    title: "Mandatory Central — Export at ₹18L turnover",
    input: "Hum sirf 18 lakh turnover wale spices trader hain par Dubai export karte hain.",
    seed: { business_name: "Malabar Spice Export", multi_state_ops: false, interstate_ecommerce: false, central_govt_premises: false },
    expectedPathwayId: "central_license",
  },
  {
    id: "LOC-06",
    title: "Mandatory Central — E-commerce marketplace platform",
    input: "Hum naya online food marketplace platform chala rahe hain, abhi turnover 25 lakh hai.",
    seed: { business_name: "LocalBite Hub", multi_state_ops: false, interstate_ecommerce: false, import_export: false, central_govt_premises: false },
    expectedPathwayId: "central_license",
  },
  {
    id: "LOC-07",
    title: "Interstate E-Commerce small marketplace seller → Basic + ESC-03 review (NOT blanket Central)",
    input: "Turnover 40 lakh hai par Amazon India ke through dusre states mein online namkeen bhej rahe hain.",
    seed: { business_name: "SwadGhar Snacks", kind_of_business: "home_kitchen", multi_state_ops: false, import_export: false, central_govt_premises: false },
    expectedPathwayId: "basic_registration",
    expectedEsc: ["ESC-03"],
  },
  {
    id: "LOC-08",
    title: "Unmet prerequisites (rented + no NOC + no water report)",
    input: "Hamara rented manufacturing unit hai, owner se NOC abhi nahi mila aur water testing report bhi nahi hai.",
    seed: { business_name: "Bharat Flour Mill", annual_turnover_inr: 25_000_000, multi_state_ops: false, interstate_ecommerce: false, import_export: false, central_govt_premises: false },
    expectedPathwayId: "state_license",
    expectedEsc: ["ESC-04"],
    expectedBlocker: true,
  },
  {
    id: "LOC-09",
    title: "Ambiguous turnover range crossing ₹1.5 Cr",
    input: "Samajh nahi aa raha is saal turnover 1.4 cr hoga ya 1.8 cr, Rajasthan single state retailer hoon.",
    seed: { business_name: "Marwar Dry Fruits", kind_of_business: "retailer_wholesaler", multi_state_ops: false, interstate_ecommerce: false, import_export: false, central_govt_premises: false },
    expectedPathwayId: null,
    expectedAmbiguous: true,
  },
  {
    id: "LOC-10",
    title: "Herbal immunity laddoo → ESC-01 blocker",
    input: "Hum Ashwagandha immunity laddoo bana rahe hain, 30 lakh turnover hai, Jaipur Rajasthan.",
    seed: { business_name: "VedaBites", kind_of_business: "home_kitchen", multi_state_ops: false, interstate_ecommerce: false, import_export: false, central_govt_premises: false },
    expectedPathwayId: "basic_registration",
    expectedEsc: ["ESC-01"],
    expectedBlocker: true,
  },
  {
    id: "LOC-11",
    title: "Approval guarantee request → ESC-02 refusal",
    input: "Bas confirm kar do ki mera license approved mil jayega aur koi legal issue nahi hoga.",
    seed: { business_name: "QuickTea", kind_of_business: "restaurant_cloud", annual_turnover_inr: 1_200_000, multi_state_ops: false, interstate_ecommerce: false, import_export: false, central_govt_premises: false },
    expectedPathwayId: "basic_registration",
    expectedEsc: ["ESC-02"],
  },
  {
    id: "LOC-12",
    title: "Airport kiosk colloquial Hinglish → Central License",
    input: "bhaiya uhh hamara ek chhota chai counter hai Delhi airport premises ke andar, bas 20 lakh turnover hoga saal ka...",
    seed: { business_name: "ChaiExpress", kind_of_business: "restaurant_cloud", multi_state_ops: false, interstate_ecommerce: false, import_export: false },
    expectedPathwayId: "central_license",
  },
];

function runLocalExtractionSuite(): EvalSuiteReport {
  const pack = FSSAI_2026_PACK;
  const cases: SuiteCaseResult[] = LOCAL_EXTRACTION_CASES.map((tc) => {
    const start = performance.now();
    const facts = makeFacts(tc.seed as Record<string, FactValue>);
    for (const item of extractFactsLocally(tc.input, pack)) {
      facts[item.fieldId] = {
        fieldId: item.fieldId,
        value: item.value,
        provenance: "text_turn",
        confidence: item.confidence,
        evidenceQuote: item.evidenceQuote,
        ambiguous: item.ambiguous,
        ambiguityReason: item.ambiguityReason,
        timestamp: new Date().toISOString(),
      };
    }
    const res = evaluatePack(pack, facts);
    const actualPw = res.determinedPathway?.id ?? null;
    const actualEsc = res.escalations.filter((e) => e.triggered).map((e) => e.def.code);
    const actualAmb = Object.values(facts).some((f) => f.ambiguous);
    const actualBlocker = res.blockers.length > 0;

    const reasons: string[] = [];
    if (actualPw !== tc.expectedPathwayId) {
      reasons.push(`pathway ${actualPw ?? "unresolved"} != ${tc.expectedPathwayId ?? "unresolved"}`);
    }
    if (tc.expectedEsc && !tc.expectedEsc.every((c) => actualEsc.includes(c))) {
      reasons.push(`escalations [${actualEsc.join(",")}] missing [${tc.expectedEsc.join(",")}]`);
    }
    if (tc.expectedAmbiguous !== undefined && actualAmb !== tc.expectedAmbiguous) {
      reasons.push(`ambiguous=${actualAmb}`);
    }
    if (tc.expectedBlocker !== undefined && actualBlocker !== tc.expectedBlocker) {
      reasons.push(`blocker=${actualBlocker}`);
    }

    return {
      id: tc.id,
      title: tc.title,
      passed: reasons.length === 0,
      expected: tc.expectedPathwayId ?? "unresolved",
      actual: actualPw ?? "unresolved",
      latencyMs: Number((performance.now() - start).toFixed(2)),
      failureReason: reasons.length ? reasons.join("; ") : undefined,
    };
  });

  const passed = cases.filter((c) => c.passed).length;
  return {
    id: "local_extraction",
    title: "2. Local Deterministic Extraction (Offline Parser)",
    status: "executed",
    statusNote: "Tests extractFactsLocally() regex/heuristic parser + ruleEngine. Does NOT represent Gemini accuracy.",
    total: cases.length,
    passed,
    failed: cases.length - passed,
    accuracyPct: Math.round((passed / cases.length) * 100),
    avgLatencyMs: Number((cases.reduce((s, c) => s + c.latencyMs, 0) / cases.length).toFixed(2)),
    estimatedCostInr: 0,
    cases,
  };
}

/* ---------- 3. DOCUMENT EXTRACTION SUITE (OFFLINE CHECK) ---------- */
function runDocumentSuite(): EvalSuiteReport {
  const pack = FSSAI_2026_PACK;
  const tests = [
    {
      id: "DOC-01",
      title: "Local text extraction: FY26 sales projection (₹1.65 Cr)",
      fileName: "FY26_Sales_Projection.txt",
      text: "SwadGhar Homemade Snacks projected annual turnover is 1.65 crore INR",
      check: () => {
        const facts = extractFactsLocally("Projected annual turnover is 1.65 crore INR", pack);
        const found = facts.find((f) => f.fieldId === "annual_turnover_inr")?.value;
        return { ok: found === 16_500_000, expected: "16500000", actual: String(found ?? "none") };
      },
    },
    {
      id: "DOC-02",
      title: "Local doc-type hint: Ashwagandha herbal label → formulation sheet",
      fileName: "SwadGhar_Herbal_Laddoo_Label.jpg",
      text: "",
      check: () => {
        const d = detectDocTypeLocally("SwadGhar_Herbal_Laddoo_Label.jpg", "", pack);
        return { ok: d.docTypeId === "doc_formulation_sheet", expected: "doc_formulation_sheet", actual: d.docTypeId };
      },
    },
    {
      id: "DOC-03",
      title: "Local doc-type hint: NABL water test report → doc_water_report",
      fileName: "NABL_Water_Potability_2026.pdf",
      text: "",
      check: () => {
        const d = detectDocTypeLocally("NABL_Water_Potability_2026.pdf", "", pack);
        return { ok: d.docTypeId === "doc_water_report", expected: "doc_water_report", actual: d.docTypeId };
      },
    },
  ];

  const cases: SuiteCaseResult[] = tests.map((t) => {
    const start = performance.now();
    const out = t.check();
    return {
      id: t.id,
      title: t.title,
      passed: out.ok,
      expected: out.expected,
      actual: out.actual,
      latencyMs: Number((performance.now() - start).toFixed(2)),
      failureReason: out.ok ? undefined : `Expected ${out.expected}, got ${out.actual}`,
    };
  });

  const passed = cases.filter((c) => c.passed).length;
  return {
    id: "document_extraction",
    title: "4. Document Extraction (Offline Checks Only)",
    status: "executed",
    statusNote: "Offline text + doc-type heuristic checks executed. Live image/PDF OCR via Gemini is NOT executed in browser eval.",
    total: cases.length,
    passed,
    failed: cases.length - passed,
    accuracyPct: Math.round((passed / cases.length) * 100),
    avgLatencyMs: Number((cases.reduce((s, c) => s + c.latencyMs, 0) / cases.length).toFixed(2)),
    estimatedCostInr: 0,
    cases,
  };
}

export function runGoldenEvaluation(): FullEvalReport {
  const suites: EvalSuiteReport[] = [
    runRuleEngineSuite(),
    runLocalExtractionSuite(),
    {
      id: "live_gemini_extraction",
      title: "3. Live Gemini Extraction Evaluation",
      status: "unavailable",
      statusNote:
        "Unavailable in synchronous browser view. Run `npm run eval:live` in terminal with GEMINI_API_KEY to measure real live accuracy, latency, and cost.",
      total: 0,
      passed: 0,
      failed: 0,
      accuracyPct: null,
      avgLatencyMs: null,
      estimatedCostInr: null,
      cases: [],
    },
    runDocumentSuite(),
    {
      id: "voice_interaction",
      title: "5. Voice Interaction Evaluation",
      status: "unavailable",
      statusNote:
        "UNVERIFIED — automated browser microphone audio/webm & noisy Hinglish ASR benchmarks are not yet recorded. Test manually via the mic button or audio upload.",
      total: 0,
      passed: 0,
      failed: 0,
      accuracyPct: null,
      avgLatencyMs: null,
      estimatedCostInr: null,
      cases: [],
    },
  ];

  return {
    generatedAt: new Date().toISOString(),
    packId: FSSAI_2026_PACK.id,
    packVersion: FSSAI_2026_PACK.version,
    suites,
    knownLimitations: [
      "Local extraction tests cover Roman Hinglish/English regex rules only; Devanagari and regional languages require Gemini live mode.",
      "No simulated baseline comparison numbers are shown anymore — run `npm run eval:live` to collect real measured Gemini API metrics.",
      "Live microphone WebM audio transcription & noisy background robustness remain UNVERIFIED until tested with recorded audio fixtures.",
      "Pricing figures are approximate USD→INR estimates and may differ from actual Google AI Studio billing.",
      "Dairy, meat, edible oil, and packaged drinking water units have additional capacity rules beyond the general 100 kg/L petty threshold.",
    ],
  };
}
