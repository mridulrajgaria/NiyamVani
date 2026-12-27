"use client";

import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Printer,
  Upload,
} from "lucide-react";
import type {
  AuditEvent,
  FactConflict,
  FactEntry,
  FactFieldDef,
  FactValue,
  JourneyPack,
  PathwayEvaluation,
  RequirementStatus,
  UploadedDocRecord,
} from "@/types/pack";
import { AllClearMotif, DocumentSpecimen } from "./EditorialMotifs";
import { cn, formatFactValue } from "@/lib/utils";

const STATUS_META: Record<
  RequirementStatus,
  {
    label: string;
    glyph: string;
    badgeCls: string;
    containerCls: string;
  }
> = {
  applicable: {
    label: "Required",
    glyph: "!",
    badgeCls: "bg-[#214B3B] text-[#FFFFFF]",
    containerCls: "border-[#E2DDD0] border-l-[5px] border-l-[#214B3B] bg-[#FFFFFF]",
  },
  conditional: {
    label: "May apply",
    glyph: "◔",
    badgeCls: "bg-[#FDF3DD] text-[#6D4908] border border-[#E8C77D]",
    containerCls: "border-[#E8C77D] border-l-[5px] border-l-[#E8B95F] bg-[#FDF3DD]/65",
  },
  unresolved: {
    label: "Needs checking",
    glyph: "?",
    badgeCls: "bg-[#F9ECE5] text-[#843B21] border border-[#DFB39E]",
    containerCls: "border-[#E3C1B0] border-l-[5px] border-l-[#C87958] bg-[#F9ECE5]/55",
  },
  inapplicable: {
    label: "Not needed",
    glyph: "—",
    badgeCls: "bg-[#ECE8DD] text-[#5B665F]",
    containerCls: "border-[#E2DDD0] border-l-[4px] border-l-[#CFC8B8] bg-[#F6F3EB]/70",
  },
};

const SAMPLE_DOCS = [
  {
    src: "/images/sample-sales-projection.jpg",
    fileName: "SwadGhar_Sales_Projection_FY26.jpg",
    title: "FY26 Sales Projection Sheet",
    titleHi: "FY26 बिक्री अनुमान पत्रक",
    caption: "Sample turnover sheet (₹1.65 Cr) — see how mismatches are caught safely.",
    captionHi: "उदाहरण बिक्री पत्रक (₹1.65 करोड़) — देखें अंतर कैसे पकड़ा जाता है।",
  },
  {
    src: "/images/sample-herbal-label.jpg",
    fileName: "SwadGhar_Herbal_Laddoo_Label.jpg",
    title: "Ashwagandha Laddoo Label",
    titleHi: "अश्वगंधा लड्डू लेबल",
    caption: "Sample food packet photo — see how health-claim checks appear.",
    captionHi: "उदाहरण उत्पाद पैकेट — देखें स्वास्थ्य-दावा जाँच कैसे दिखती है।",
  },
];

const BUSINESS_FACT_GROUPS: {
  id: string;
  title: string;
  description: string;
  fieldIds: string[];
}[] = [
  {
    id: "identity",
    title: "Who you are",
    description: "Your name, brand name, and registered business name stay separate so nothing is guessed.",
    fieldIds: ["owner_name", "business_name", "legal_entity_name", "entity_type"],
  },
  {
    id: "activity",
    title: "What you make or sell",
    description: "The type of food work you do and any special health or herbal claims.",
    fieldIds: ["kind_of_business", "food_categories", "has_proprietary_or_herbal_claims"],
  },
  {
    id: "location",
    title: "Where you work",
    description: "Your city, state, and whether your kitchen or shop is owned or rented.",
    fieldIds: [
      "city_name",
      "state_name",
      "premises_ownership",
      "has_premises_noc",
      "central_govt_premises",
    ],
  },
  {
    id: "financial",
    title: "Sales, scale & water",
    description: "Approximate yearly sales, daily output, water usage, and food safety plan.",
    fieldIds: [
      "annual_turnover_inr",
      "daily_capacity_kg",
      "water_used_as_ingredient",
      "is_packaged_water_or_carbonated",
      "uses_groundwater",
      "has_water_test_report",
      "has_pesticide_residue_report",
      "has_food_safety_plan",
    ],
  },
  {
    id: "ecommerce",
    title: "Selling online & across states",
    description: "Whether you ship to other states, sell on apps, or import/export food.",
    fieldIds: [
      "multi_state_ops",
      "interstate_ecommerce",
      "ecommerce_role",
      "import_export",
      "has_iec_code",
      "requested_official_approval",
    ],
  },
];

const VERIFICATION_LABEL: Record<string, { label: string; cls: string }> = {
  USER_CONFIRMED: { label: "✓ Confirmed by you", cls: "bg-[#DCE5D9] text-[#214B3B]" },
  DOCUMENT_SUPPORTED: { label: "From your document", cls: "bg-[#E6EEF2] text-[#35566B]" },
  EXTRACTED: { label: "Noted from chat", cls: "bg-[#EDE9DE] text-[#5B665F]" },
  NEEDS_CLARIFICATION: { label: "? Please confirm", cls: "bg-[#FDF3DD] text-[#6D4908] border border-[#E8C77D]" },
  CONFLICTED: { label: "! Doesn’t match", cls: "bg-[#F9ECE5] text-[#843B21] border border-[#DFB39E]" },
  UNVERIFIED: { label: "Needs check", cls: "bg-[#EDE9DE] text-[#5B665F]" },
};

const FRIENDLY_PROVENANCE_EN: Record<string, string> = {
  voice_turn: "From what you said",
  text_turn: "From your message",
  manual_edit: "You typed or confirmed this",
  document_upload: "Read from your uploaded file",
  scenario_step: "From the example story",
  system_derived: "Worked out from your licence type",
};

const FRIENDLY_PROVENANCE_HI: Record<string, string> = {
  voice_turn: "आपकी बोली हुई जानकारी से",
  text_turn: "आपके संदेश से",
  manual_edit: "आपने खुद भरा या पुष्टि की",
  document_upload: "अपलोड की गई फ़ाइल से पढ़ा गया",
  scenario_step: "उदाहरण कहानी से",
  system_derived: "आपके लाइसेंस प्रकार से निकाला गया",
};

const BUSINESS_FACT_GROUPS_HI: Record<string, { title: string; description: string }> = {
  identity: {
    title: "आप कौन हैं",
    description: "आपका नाम, ब्रांड नाम और पंजीकृत कानूनी नाम अलग-अलग रहते हैं ताकि कोई अंदाज़ा न लगे।",
  },
  activity: {
    title: "आप क्या बनाते या बेचते हैं",
    description: "आपके खाद्य व्यवसाय का प्रकार और किसी विशेष हर्बल/स्वास्थ्य दावे की जानकारी।",
  },
  location: {
    title: "आप कहाँ से काम करते हैं",
    description: "आपका शहर, राज्य और क्या किचन या दुकान खुद की है या किराए पर।",
  },
  financial: {
    title: "बिक्री, क्षमता और पानी",
    description: "अनुमानित सालाना बिक्री, रोज़ाना उत्पादन, पानी का उपयोग और स्वच्छता योजना।",
  },
  ecommerce: {
    title: "ऑनलाइन और अन्य राज्यों में बिक्री",
    description: "क्या आप दूसरे राज्यों में माल भेजते हैं, ऐप्स पर बेचते हैं या आयात/निर्यात करते हैं।",
  },
};

const VERIFICATION_LABEL_HI: Record<string, { label: string; cls: string }> = {
  USER_CONFIRMED: { label: "✓ आपने पुष्टि की", cls: "bg-[#DCE5D9] text-[#214B3B]" },
  DOCUMENT_SUPPORTED: { label: "दस्तावेज़ से मिला", cls: "bg-[#E6EEF2] text-[#35566B]" },
  EXTRACTED: { label: "चैट से दर्ज", cls: "bg-[#EDE9DE] text-[#5B665F]" },
  NEEDS_CLARIFICATION: { label: "? कृपया पुष्टि करें", cls: "bg-[#FDF3DD] text-[#6D4908] border border-[#E8C77D]" },
  CONFLICTED: { label: "! मेल नहीं खाता", cls: "bg-[#F9ECE5] text-[#843B21] border border-[#DFB39E]" },
  UNVERIFIED: { label: "जाँच आवश्यक", cls: "bg-[#EDE9DE] text-[#5B665F]" },
};

function cleanCustomerCopy(text: string): string {
  return text.replace(/\s*\(NEEDS_OFFICIAL_REVIEW\)/g, " — worth checking with your local office");
}

function formatReadableValue(
  pack: JourneyPack,
  fieldId: string,
  val: FactValue
): string {
  const def = pack.factFields.find((f) => f.id === fieldId);
  if (def?.type === "enum" && def.options && typeof val === "string") {
    const opt = def.options.find((o) => o.value === val);
    if (opt) return opt.label;
  }
  return formatFactValue(val, def?.unit);
}

function friendlySourceTitle(pack: JourneyPack, sid: string): string {
  const src = pack.sources.find((s) => s.id === sid);
  if (!src) return "Official rule";
  const short = src.title.split("—")[0].replace(/^FSS\s*\([^)]+\)\s*/i, "FSS ").trim();
  return short.length > 44 ? `${short.slice(0, 42).trim()}…` : short;
}

function guessDocSpecimen(docId: string, name: string): "id" | "noc" | "lab" | "plan" | "photo" | "default" {
  const t = `${docId} ${name}`.toLowerCase();
  if (t.includes("photo") && !t.includes("id")) return "photo";
  if (t.includes("id") || t.includes("pan") || t.includes("aadhaar")) return "id";
  if (t.includes("noc") || t.includes("landlord") || t.includes("premises") || t.includes("rent")) return "noc";
  if (t.includes("water") || t.includes("lab") || t.includes("test") || t.includes("pesticide")) return "lab";
  if (t.includes("blueprint") || t.includes("layout") || t.includes("plan") || t.includes("fsms")) return "plan";
  return "default";
}

/* ---------------- 1. REQUIREMENTS ---------------- */
export function ComplianceMatrixView({
  pack,
  lang,
  evaluation,
  onOpenSource,
}: {
  pack: JourneyPack;
  lang: "hinglish" | "english";
  evaluation: PathwayEvaluation;
  onOpenSource: (id: string) => void;
}) {
  const [filter, setFilter] = useState<"all" | RequirementStatus | "blockers">("all");
  const [openWhyIds, setOpenWhyIds] = useState<Set<string>>(new Set());
  const [openTechIds, setOpenTechIds] = useState<Set<string>>(new Set());
  const [showTierTrace, setShowTierTrace] = useState(false);

  const toggleSet = (setter: React.Dispatch<React.SetStateAction<Set<string>>>, id: string) => {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const rows = evaluation.requirements.filter((r) => {
    if (filter === "all") return true;
    if (filter === "blockers") return r.blocker;
    return r.status === filter;
  });

  const isHi = lang !== "english";
  const filterOptions: {
    id: "all" | RequirementStatus | "blockers";
    label: string;
    count: number;
    activeCls: string;
  }[] = [
    { id: "all", label: isHi ? "सभी" : "All", count: evaluation.requirements.length, activeCls: "bg-[#214B3B] text-[#FFFFFF]" },
    { id: "applicable", label: isHi ? "आवश्यक" : "Required", count: evaluation.counts.applicable, activeCls: "bg-[#214B3B] text-[#FFFFFF]" },
    { id: "conditional", label: isHi ? "लागू हो सकता है" : "May apply", count: evaluation.counts.conditional, activeCls: "bg-[#E8B95F] text-[#29352E]" },
    { id: "unresolved", label: isHi ? "जाँच आवश्यक" : "Needs checking", count: evaluation.counts.unresolved, activeCls: "bg-[#C87958] text-[#FFFFFF]" },
    { id: "inapplicable", label: isHi ? "आवश्यक नहीं" : "Not needed", count: evaluation.counts.inapplicable, activeCls: "bg-[#5B665F] text-[#FFFFFF]" },
    { id: "blockers", label: isHi ? "अभी बाकी" : "Still missing", count: evaluation.blockers.length, activeCls: "bg-[#843B21] text-[#FFFFFF]" },
  ];

  return (
    <div className="h-full min-w-0 overflow-x-hidden overflow-y-auto bg-[#F6F3EB] px-4 py-6 sm:px-8 sm:py-8">
      <div className="mx-auto min-w-0 max-w-4xl space-y-6">
        <header className="overflow-hidden rounded-[12px] border border-[#E2DDD0] bg-[#FFFFFF]">
          <div className="grid grid-cols-1 items-center md:grid-cols-12">
            <div className="space-y-1.5 p-5 sm:p-6 md:col-span-6">
              <p className="text-[12px] font-semibold text-[#843B21]">
                {evaluation.determinedPathway
                  ? isHi
                    ? `आपके ${evaluation.determinedPathway.label} के लिए`
                    : `For your ${evaluation.determinedPathway.label}`
                  : isHi
                  ? "अब तक की जानकारी के आधार पर"
                  : "Based on what you’ve shared so far"}
              </p>
              <h1 className="font-serif text-[28px] font-medium leading-tight tracking-tight text-[#29352E] sm:text-[32px]">
                {isHi ? "आपके व्यवसाय के लिए आवश्यक चीज़ें" : "What your business needs"}
              </h1>
              <p className="text-[13.5px] leading-relaxed text-[#5B665F]">
                {isHi ? (
                  <>
                    सरल भाषा में जानने के लिए किसी भी आइटम पर{" "}
                    <strong className="font-medium text-[#29352E]">यह क्यों लागू होता है?</strong>{" "}
                    दबाएँ।
                  </>
                ) : (
                  <>
                    Tap <strong className="font-medium text-[#29352E]">Why does this apply?</strong>{" "}
                    on any item for a plain explanation and next step.
                  </>
                )}
              </p>
            </div>
            <div className="h-36 bg-[#F6F3EB] md:col-span-6 md:h-full md:min-h-[168px]">
              <img
                src="/images/business-stages-banner.jpg"
                alt="Three food business stages: home kitchen, growing storefront, and larger facility"
                className="h-full w-full object-cover object-center"
              />
            </div>
          </div>
        </header>

        {/* Differentiated Colour-Coded Status Filter Chips */}
        <div className="flex flex-wrap gap-2">
          {filterOptions.map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[7px] px-3 py-1.5 text-[12.5px] font-medium whitespace-nowrap transition",
                  active
                    ? f.activeCls
                    : "border border-[#D9D3C5] bg-[#FFFFFF] text-[#29352E] hover:border-[#214B3B]/40"
                )}
              >
                <span>{f.label}</span>
                <span className={cn("tabular-nums text-[11.5px]", active ? "opacity-90" : "text-[#6E7872]")}>
                  {f.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Distinct Status-Tinted Requirement Rows */}
        <div className="space-y-3">
          {rows.length === 0 ? (
            <div className="rounded-[10px] border border-[#E2DDD0] bg-[#FFFFFF] py-12 text-center text-[14px] text-[#5B665F]">
              {isHi ? "इस समूह में अभी कुछ नहीं है।" : "Nothing in this group right now."}
            </div>
          ) : (
            rows.map((r) => {
              const st = STATUS_META[r.status];
              const isWhyOpen = openWhyIds.has(r.def.id);
              const isTechOpen = openTechIds.has(r.def.id);
              const primarySourceId = r.def.sourceIds[0];

              const statusHeadline =
                r.status === "applicable" && r.compliance === "met"
                  ? isHi
                    ? "✓ तैयार"
                    : "✓ Ready"
                  : r.status === "applicable" && r.compliance === "unmet"
                  ? isHi
                    ? "! अभी बाकी है"
                    : "! Still missing"
                  : r.status === "conditional"
                  ? isHi
                    ? "◔ लागू हो सकता है — एक जानकारी जाँचें"
                    : "◔ May apply — let’s check one detail"
                  : r.status === "unresolved"
                  ? isHi
                    ? "? जाँच आवश्यक"
                    : "? Needs checking"
                  : r.status === "inapplicable"
                  ? isHi
                    ? "— आवश्यक नहीं"
                    : "— Not needed"
                  : `${st.glyph} ${st.label}`;

              const itemContainerCls =
                r.status === "applicable" && r.compliance === "met"
                  ? "border-[#AABBA8] border-l-[5px] border-l-[#214B3B] bg-[#DCE5D9]/55"
                  : r.status === "applicable" && r.compliance === "unmet"
                  ? "border-[#DFB39E] border-l-[5px] border-l-[#C87958] bg-[#FFFFFF]"
                  : st.containerCls;

              const itemBadgeCls =
                r.status === "applicable" && r.compliance === "met"
                  ? "bg-[#214B3B] text-[#FFFFFF]"
                  : r.status === "applicable" && r.compliance === "unmet"
                  ? "bg-[#F9ECE5] text-[#843B21] border border-[#DFB39E]"
                  : st.badgeCls;

              return (
                <article
                  key={r.def.id}
                  className={cn("min-w-0 rounded-[9px] border px-4 py-4 sm:px-5", itemContainerCls)}
                >
                  <div className="flex flex-col items-start gap-3 sm:flex-row sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-[5px] px-2 py-0.5 text-[11.5px] font-semibold",
                          itemBadgeCls
                        )}
                      >
                        {statusHeadline}
                      </span>
                      <h2 className="mt-2 font-serif text-[19px] font-medium leading-snug text-[#29352E]">
                        {r.def.title}
                      </h2>
                      <p className="mt-1 max-w-2xl text-[13.5px] leading-relaxed text-[#5B665F]">
                        {cleanCustomerCopy(
                          lang === "hinglish"
                            ? r.def.descriptionHinglish
                            : r.def.descriptionEnglish
                        )}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleSet(setOpenWhyIds, r.def.id)}
                      className="inline-flex h-9 shrink-0 items-center gap-1 rounded-[7px] border border-[#CFC8B8] bg-[#FFFFFF] px-3 text-[12.5px] font-medium text-[#214B3B] transition hover:border-[#214B3B]"
                    >
                      <span>
                        {isWhyOpen
                          ? isHi
                            ? "विवरण छुपाएँ"
                            : "Hide details"
                          : isHi
                          ? "यह क्यों लागू होता है?"
                          : "Why does this apply?"}
                      </span>
                      {isWhyOpen ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>

                  {/* Expandable Friendly Explanation */}
                  {isWhyOpen && (
                    <div className="animate-reveal mt-4 space-y-3 border-t border-[#E2DDD0] pt-4 text-[13.5px]">
                      {(r.status === "applicable" || r.status === "conditional") && (
                        <div className="rounded-[7px] bg-[#F6F3EB] px-3.5 py-2.5">
                          <p className="text-[11.5px] font-semibold text-[#214B3B]">
                            {isHi ? "अब आपको क्या करना चाहिए" : "What you should do next"}
                          </p>
                          <p className="mt-0.5 leading-relaxed text-[#29352E]">
                            {lang === "hinglish"
                              ? r.def.remediationHinglish
                              : r.def.remediationEnglish}
                          </p>
                        </div>
                      )}

                      {r.status === "unresolved" && (
                        <div className="rounded-[7px] bg-[#FDF3DD] px-3.5 py-2.5 text-[#6D4908]">
                          <p className="font-medium">
                            {r.trace.unknownConditions.length > 0
                              ? isHi
                                ? "इसकी पुष्टि करने के लिए हमें आपसे एक और जानकारी चाहिए।"
                                : "We need one more answer from you before confirming whether this applies."
                              : isHi
                              ? "इसकी पुष्टि आपके स्थानीय खाद्य सुरक्षा कार्यालय से करना बेहतर है।"
                              : "This depends on a quick confirmation from your food safety office."}
                          </p>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-[12.5px]">
                        {primarySourceId ? (
                          <button
                            type="button"
                            onClick={() => onOpenSource(primarySourceId)}
                            className="inline-flex items-center gap-1.5 font-medium text-[#214B3B] underline decoration-[#AABBA8] underline-offset-4 hover:decoration-[#214B3B]"
                          >
                            <BookOpen strokeWidth={1.6} className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              {isHi ? "स्रोत: " : "Source: "}
                              {friendlySourceTitle(pack, primarySourceId)}
                            </span>
                          </button>
                        ) : (
                          <span />
                        )}

                        <button
                          type="button"
                          onClick={() => toggleSet(setOpenTechIds, r.def.id)}
                          className="text-[12px] text-[#6E7872] underline decoration-[#D5CFC0] underline-offset-4 hover:text-[#29352E]"
                        >
                          {isTechOpen
                            ? isHi
                              ? "तकनीकी जाँच छुपाएँ"
                              : "Hide technical rule check"
                            : isHi
                            ? "ऑडिटर के लिए: तकनीकी नियम जाँच देखें"
                            : "For auditors: inspect rule check"}
                        </button>
                      </div>

                      {/* Opt-in Technical Trace (never shown by default) */}
                      {isTechOpen && (
                        <div className="animate-reveal space-y-2.5 border-l-2 border-[#CFC8B8] bg-[#F6F3EB] px-4 py-3 text-[12px] text-[#29352E]">
                          <p className="font-medium text-[#214B3B]">
                            <span className="font-mono">{r.trace.ruleId}</span> → {r.trace.outcome}
                          </p>
                          {r.trace.evaluatedFacts.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {r.trace.evaluatedFacts.map((ef) => (
                                <span
                                  key={ef.fieldId}
                                  className="max-w-full break-words border border-[#E2DDD0] bg-[#FFFFFF] px-2 py-0.5 font-mono text-[10.5px]"
                                >
                                  {ef.fieldId}:{" "}
                                  {ef.value === undefined ? "missing" : formatFactValue(ef.value)}{" "}
                                  <span className="text-[#5B665F]">({ef.verificationStatus})</span>
                                </span>
                              ))}
                            </div>
                          )}
                          {r.trace.phases && r.trace.phases.length > 0 && (
                            <div className="divide-y divide-[#E2DDD0] border border-[#E2DDD0] bg-[#FFFFFF]">
                              {r.trace.phases.map((ph) => (
                                <div key={ph.phase} className="px-3 py-2">
                                  <div className="flex items-center justify-between gap-2 font-medium">
                                    <span>{ph.label}</span>
                                    <span className="text-[11px] text-[#5B665F]">
                                      {ph.phase === "conditional_scope"
                                        ? ph.result === true
                                          ? "Further review required"
                                          : ph.result === false
                                          ? "Direct requirement"
                                          : "Needs check"
                                        : ph.result === true
                                        ? "Met"
                                        : ph.result === false
                                        ? "Not met"
                                        : "Unknown"}
                                    </span>
                                  </div>
                                  {ph.satisfiedConditions.length > 0 && (
                                    <p className="mt-0.5 text-[#214B3B]">
                                      Met: {ph.satisfiedConditions.join(" · ")}
                                    </p>
                                  )}
                                  {ph.unsatisfiedConditions.length > 0 && (
                                    <p className="mt-0.5 text-[#5B665F]">
                                      Not met: {ph.unsatisfiedConditions.join(" · ")}
                                    </p>
                                  )}
                                  {ph.unknownConditions.length > 0 && (
                                    <p className="mt-0.5 text-[#6D4908]">
                                      Unknown: {ph.unknownConditions.join(" · ")}
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                          {r.trace.sourceVersions.map((sv) => (
                            <button
                              key={sv.id}
                              type="button"
                              onClick={() => onOpenSource(sv.id)}
                              className="block w-full border border-[#E2DDD0] bg-[#FFFFFF] px-3 py-1.5 text-left text-[11px] hover:border-[#214B3B]/40"
                            >
                              <span className="font-mono font-medium text-[#214B3B]">{sv.id}</span>{" "}
                              — {sv.title} (Eff. {sv.effectiveDate} · {sv.verificationStatus})
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>

        {/* Collapsible Licence Tier Explainer */}
        <section className="rounded-[10px] border border-[#E2DDD0] bg-[#FFFFFF] px-5 py-4">
          <button
            type="button"
            onClick={() => setShowTierTrace((v) => !v)}
            className="flex w-full items-center justify-between gap-3 text-left"
          >
            <div>
              <h2 className="font-serif text-[18px] font-medium text-[#29352E]">
                {isHi
                  ? "हमने आपकी लाइसेंस श्रेणी कैसे चुनी"
                  : "How we picked your licence category"}
              </h2>
              <p className="text-[12.5px] text-[#5B665F]">
                {isHi
                  ? "देखें कि कौन-सी लाइसेंस श्रेणी आपके वर्तमान व्यवसाय विवरण से मेल खाती है।"
                  : "See which licence levels match your current business details."}
              </p>
            </div>
            <span className="shrink-0 text-[12.5px] font-medium text-[#214B3B]">
              {showTierTrace
                ? isHi
                  ? "छुपाएँ"
                  : "Hide"
                : isHi
                ? "देखें"
                : "Show"}
            </span>
          </button>

          {showTierTrace && (
            <div className="animate-reveal mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {evaluation.pathwayTrace.map((t) => {
                const selected = evaluation.determinedPathway?.id === t.pathwayId;
                return (
                  <div
                    key={t.pathwayId}
                    className={cn(
                      "rounded-[8px] border p-3.5 text-[12.5px]",
                      selected
                        ? "border-[#214B3B] bg-[#DCE5D9]/55"
                        : t.result === undefined
                        ? "border-[#E8C77D] bg-[#FDF3DD]/65"
                        : "border-[#E2DDD0] bg-[#F6F3EB]"
                    )}
                  >
                    <p className="font-semibold text-[#29352E]">
                      {selected ? "✓ " : ""}
                      {t.label}
                    </p>
                    <p className="mt-1 text-[12px] text-[#5B665F]">{t.matchedReason}</p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/* ---------------- 2. DOCUMENTS ---------------- */
export function DocumentVaultView({
  pack,
  lang,
  evaluation,
  uploadedDocs,
  onToggleMockDoc,
  onUpdateDocType,
  onUploadFile,
  onOpenSource,
}: {
  pack: JourneyPack;
  lang: "hinglish" | "english";
  evaluation: PathwayEvaluation;
  uploadedDocs: UploadedDocRecord[];
  onToggleMockDoc: (docId: string, docName: string) => void;
  onUpdateDocType: (docId: string, docTypeId: string, markVerified?: boolean) => void;
  onUploadFile: (file: File) => void;
  onOpenSource: (id: string) => void;
}) {
  const isHi = lang !== "english";
  const requiredDocs = evaluation.documents.filter((d) => d.status === "applicable");
  const conditionalDocs = evaluation.documents.filter(
    (d) => d.status === "conditional" || d.status === "unresolved"
  );
  const notNeededDocs = evaluation.documents.filter((d) => d.status === "inapplicable");
  const [loadingSample, setLoadingSample] = useState<string | null>(null);
  const [showNotNeeded, setShowNotNeeded] = useState(false);

  const trySampleImage = async (src: string, fileName: string) => {
    setLoadingSample(fileName);
    try {
      const res = await fetch(src);
      const blob = await res.blob();
      const file = new File([blob], fileName, { type: blob.type || "image/jpeg" });
      await onUploadFile(file);
    } finally {
      setLoadingSample(null);
    }
  };

  const renderDocRow = (d: (typeof evaluation.documents)[number]) => {
    const specimen = guessDocSpecimen(d.def.id, d.def.name);
    const isConditional = d.status === "conditional" || d.status === "unresolved";
    const rowCls = d.uploaded
      ? "border-[#AABBA8] bg-[#DCE5D9]/55"
      : isConditional
      ? "border-[#E8C77D] bg-[#FDF3DD]/60"
      : "border-[#E2DDD0] bg-[#FFFFFF]";

    return (
      <article
        key={d.def.id}
        className={cn(
          "flex flex-col gap-4 rounded-[9px] border p-4 sm:flex-row sm:items-center sm:justify-between",
          rowCls
        )}
      >
        <div className="flex min-w-0 flex-1 items-start gap-3.5">
          <DocumentSpecimen kind={specimen} className="hidden h-14 w-12 shrink-0 sm:block" />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "rounded-[4px] px-2 py-0.5 text-[11px] font-semibold",
                  d.uploaded
                    ? "bg-[#214B3B] text-[#FFFFFF]"
                    : isConditional
                    ? "bg-[#E8B95F] text-[#29352E]"
                    : "bg-[#F9ECE5] text-[#843B21]"
                )}
              >
                {d.uploaded
                  ? isHi
                    ? "✓ तैयार"
                    : "✓ Ready"
                  : isConditional
                  ? isHi
                    ? "◔ लग सकता है"
                    : "◔ May be needed"
                  : isHi
                  ? "! आवश्यक"
                  : "! Needed"}
              </span>
              <h3 className="font-serif text-[18px] font-medium leading-snug text-[#29352E]">
                {lang === "hinglish" ? d.def.hinglishName : d.def.name}
              </h3>
            </div>
            <p className="text-[13px] leading-relaxed text-[#5B665F]">
              {lang === "hinglish" ? d.def.purposeHinglish : d.def.purposeEnglish}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#6E7872]">
              <span>
                {isHi ? "स्वीकार्य प्रारूप: " : "Accepted: "}
                {d.def.maxSizeNote}
              </span>
              {d.def.sourceIds[0] && (
                <button
                  type="button"
                  onClick={() => onOpenSource(d.def.sourceIds[0])}
                  className="font-medium text-[#214B3B] underline decoration-[#AABBA8] underline-offset-4 hover:decoration-[#214B3B]"
                >
                  {isHi ? "यह क्यों माँगा गया है?" : "Why is this asked?"}
                </button>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onToggleMockDoc(d.def.id, d.def.name)}
          className={cn(
            "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-[7px] border px-3.5 text-[12.5px] font-medium whitespace-nowrap transition",
            d.uploaded
              ? "border-[#214B3B] bg-[#FFFFFF] text-[#214B3B] hover:bg-[#F6F3EB]"
              : "bg-[#214B3B] border-[#214B3B] text-[#FFFFFF] hover:bg-[#18382C]"
          )}
        >
          {d.uploaded ? (
            <>
              <Check className="h-3.5 w-3.5" />
              {isHi ? "तैयार (हटाएँ)" : "Ready (undo)"}
            </>
          ) : (
            isHi ? "यह तैयार है" : "I have this ready"
          )}
        </button>
      </article>
    );
  };

  return (
    <div className="h-full min-w-0 overflow-x-hidden overflow-y-auto bg-[#F6F3EB] px-4 py-6 sm:px-8 sm:py-8">
      <div className="mx-auto min-w-0 max-w-4xl space-y-7">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-xl space-y-1.5">
            <h1 className="font-serif text-[28px] font-medium leading-tight tracking-tight text-[#29352E] sm:text-[34px]">
              {isHi ? "आपके कागज़" : "Your papers"}
            </h1>
            <p className="text-[14.5px] leading-relaxed text-[#5B665F]">
              {isHi
                ? "आवेदन करने से पहले ये कागज़ तैयार रखें। कोई PDF या फ़ोटो अपलोड करें — हम उसे पढ़ेंगे और कोई अंतर होने पर बताएँगे।"
                : "Arrange these papers before you apply. Upload a photo or PDF and we’ll read it and warn you if anything doesn’t match."}
            </p>
          </div>
          <label className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-[8px] bg-[#214B3B] px-4 text-[13px] font-medium text-[#FFFFFF] transition hover:bg-[#18382C]">
            <Upload strokeWidth={1.7} className="h-3.5 w-3.5" />
            {isHi ? "PDF या फ़ोटो अपलोड करें" : "Upload PDF or Photo"}
            <input
              id="documents-file-upload"
              type="file"
              accept=".pdf,image/*,.txt,.csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onUploadFile(f);
                e.target.value = "";
              }}
            />
          </label>
        </header>

        {/* Progress strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[9px] border border-[#E2DDD0] bg-[#FFFFFF] px-4 py-3 text-[13px]">
          <span className="font-medium text-[#29352E]">
            {isHi
              ? `${evaluation.counts.docsRequired} में से ${evaluation.counts.docsUploaded} आवश्यक कागज़ तैयार`
              : `${evaluation.counts.docsUploaded} of ${evaluation.counts.docsRequired} required papers ready`}
          </span>
          <div className="h-2 w-full max-w-[260px] overflow-hidden rounded-full bg-[#ECE7DB]">
            <div
              className="h-full rounded-full bg-[#214B3B] transition-all duration-300"
              style={{
                width: `${
                  evaluation.counts.docsRequired > 0
                    ? Math.round(
                        (evaluation.counts.docsUploaded / evaluation.counts.docsRequired) * 100
                      )
                    : 0
                }%`,
              }}
            />
          </div>
        </div>

        {/* Visible Sample Document Photos */}
        <section className="rounded-[10px] border border-[#E8C77D] bg-[#FDF3DD]/65 p-4">
          <p className="text-[12.5px] font-semibold text-[#6D4908]">
            {isHi
              ? "उदाहरण कागज़ या उत्पाद पैकेट स्कैन करके देखें"
              : "Try scanning an example paper or product packet"}
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {SAMPLE_DOCS.map((s) => (
              <div
                key={`top-${s.fileName}`}
                className="flex items-start gap-3 rounded-[8px] border border-[#E2DDD0] bg-[#FFFFFF] p-2.5"
              >
                <img
                  src={s.src}
                  alt={s.title}
                  className="h-20 w-24 shrink-0 rounded-[5px] border border-[#E2DDD0] object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-[#29352E]">
                    {isHi ? s.titleHi : s.title}
                  </p>
                  <p className="mt-0.5 text-[12px] leading-snug text-[#5B665F]">
                    {isHi ? s.captionHi : s.caption}
                  </p>
                  <button
                    type="button"
                    disabled={loadingSample === s.fileName}
                    onClick={() => trySampleImage(s.src, s.fileName)}
                    className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-medium text-[#214B3B] underline decoration-[#AABBA8] underline-offset-4 hover:decoration-[#214B3B] disabled:opacity-50"
                  >
                    {loadingSample === s.fileName
                      ? isHi
                        ? "पढ़ा जा रहा है…"
                        : "Reading…"
                      : isHi
                      ? "यह उदाहरण आज़माएँ"
                      : "Try this sample"}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Uploaded files (exclude synthetic manual checkboxes) */}
        {uploadedDocs.filter((d) => !d.extractedSummary.startsWith("Marked ready manually")).length > 0 && (
          <section className="space-y-2.5">
            <h2 className="font-serif text-[20px] font-medium text-[#29352E]">
              {isHi
                ? `आपकी अपलोड की गई फ़ाइलें (${uploadedDocs.filter((d) => !d.extractedSummary.startsWith("Marked ready manually")).length})`
                : `Files you uploaded (${uploadedDocs.filter((d) => !d.extractedSummary.startsWith("Marked ready manually")).length})`}
            </h2>
            <div className="space-y-2.5">
              {uploadedDocs
                .filter((d) => !d.extractedSummary.startsWith("Marked ready manually"))
                .map((d) => (
                <div
                  key={d.id}
                  className={cn(
                    "space-y-2 rounded-[9px] border p-4 text-[13px]",
                    d.conflictsDetected.length > 0
                      ? "border-[#DFB39E] bg-[#F9ECE5]/70"
                      : d.verificationStatus === "verified"
                      ? "border-[#AABBA8] bg-[#DCE5D9]/55"
                      : "border-[#E8C77D] bg-[#FDF3DD]/65"
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                      <FileText strokeWidth={1.6} className="h-4 w-4 shrink-0 text-[#214B3B]" />
                      <span className="truncate font-semibold text-[#29352E]">{d.fileName}</span>
                      <span
                        className={cn(
                          "rounded-[4px] px-2 py-0.5 text-[11px] font-semibold",
                          d.verificationStatus === "verified"
                            ? "bg-[#214B3B] text-[#FFFFFF]"
                            : "bg-[#FFFFFF] text-[#6D4908]"
                        )}
                      >
                        {d.verificationStatus === "verified"
                          ? isHi
                            ? "✓ पुष्टि हुई"
                            : "✓ Confirmed"
                          : d.verificationStatus === "mapped_unverified"
                          ? isHi
                            ? "मिलान हुआ — नीचे पुष्टि करें"
                            : "Matched — confirm below"
                          : isHi
                          ? "चुनें यह कौन-सा कागज़ है"
                          : "Choose which paper this is"}
                      </span>
                    </div>

                    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                      <select
                        id={`doc-type-${d.id}`}
                        aria-label={`Document type for ${d.fileName}`}
                        value={d.docTypeId}
                        onChange={(e) => onUpdateDocType(d.id, e.target.value, false)}
                        className="h-9 w-full rounded-[6px] border border-[#CFC8B8] bg-[#FFFFFF] px-2.5 text-[12px] text-[#29352E] sm:w-auto sm:max-w-[230px]"
                      >
                        <option value="general">
                          {isHi ? "अभी मिलान नहीं हुआ" : "Not matched yet"}
                        </option>
                        {pack.documents.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {lang === "hinglish" ? opt.hinglishName : opt.name}
                          </option>
                        ))}
                      </select>
                      {d.docTypeId !== "general" && d.verificationStatus !== "verified" && (
                        <button
                          type="button"
                          onClick={() => onUpdateDocType(d.id, d.docTypeId, true)}
                          className="h-9 rounded-[6px] bg-[#214B3B] px-3 text-[12px] font-medium whitespace-nowrap text-[#FFFFFF] hover:bg-[#18382C]"
                        >
                          {isHi ? "सही है" : "Looks right"}
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="pl-6 text-[12.5px] text-[#5B665F]">{d.extractedSummary}</p>
                  {d.warning && <p className="pl-6 text-[12px] text-[#6D4908]">{d.warning}</p>}
                  {d.conflictsDetected.length > 0 && (
                    <p className="ml-6 inline-flex items-center gap-1.5 font-medium text-[#843B21]">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      {isHi ? "पिछली जानकारी से मेल नहीं खाता: " : "Doesn’t match earlier details: "}
                      {d.conflictsDetected.join("; ")}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Group 1: Required */}
        <section className="space-y-3">
          <h2 className="font-serif text-[20px] font-medium text-[#29352E]">
            {isHi
              ? `आवश्यक कागज़ (${requiredDocs.length})`
              : `Required papers (${requiredDocs.length})`}
          </h2>
          <div className="space-y-2.5">{requiredDocs.map(renderDocRow)}</div>
        </section>

        {/* Group 2: Conditional */}
        {conditionalDocs.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-serif text-[20px] font-medium text-[#29352E]">
              {isHi
                ? `स्थिति के अनुसार लग सकते हैं (${conditionalDocs.length})`
                : `May be needed depending on your details (${conditionalDocs.length})`}
            </h2>
            <div className="space-y-2.5">{conditionalDocs.map(renderDocRow)}</div>
          </section>
        )}

        {/* Group 3: Not needed right now */}
        {notNeededDocs.length > 0 && (
          <section className="rounded-[9px] border border-[#E2DDD0] bg-[#FFFFFF]/70 px-4 py-3">
            <button
              type="button"
              onClick={() => setShowNotNeeded((v) => !v)}
              className="flex w-full items-center justify-between text-left text-[13px] font-medium text-[#5B665F]"
            >
              <span>
                {isHi
                  ? `अभी आवश्यक नहीं (${notNeededDocs.length})`
                  : `Not needed for your business right now (${notNeededDocs.length})`}
              </span>
              <span>{showNotNeeded ? (isHi ? "छुपाएँ" : "Hide") : isHi ? "देखें" : "Show"}</span>
            </button>
            {showNotNeeded && (
              <ul className="mt-3 space-y-1.5 border-t border-[#E2DDD0] pt-3 text-[13px] text-[#5B665F]">
                {notNeededDocs.map((d) => (
                  <li key={d.def.id}>— {lang === "hinglish" ? d.def.hinglishName : d.def.name}</li>
                ))}
              </ul>
            )}
          </section>
        )}

      </div>
    </div>
  );
}

/* ---------------- 3. APPLICATION PREVIEW ---------------- */
export function MockDraftView({
  pack,
  lang = "english",
  facts,
  evaluation,
  onDownloadJson,
  onPrint,
}: {
  pack: JourneyPack;
  lang?: "hinglish" | "english";
  facts: Record<string, FactEntry>;
  evaluation: PathwayEvaluation;
  onDownloadJson: () => void;
  onPrint: () => void;
}) {
  const isHi = lang !== "english";
  const pw = evaluation.determinedPathway;

  return (
    <div className="h-full overflow-y-auto bg-[#F6F3EB] px-4 py-6 sm:px-8 sm:py-8">
      <div className="mx-auto max-w-3xl space-y-5">
        <header className="no-print flex flex-wrap items-end justify-between gap-4 sm:flex-nowrap">
          <div className="min-w-0 space-y-1">
            <h1 className="font-serif text-[28px] font-medium leading-tight tracking-tight text-[#29352E] sm:text-[34px]">
              {isHi ? "आवेदन पूर्वावलोकन" : "Application Preview"}
            </h1>
            <p className="text-[14px] text-[#5B665F]">
              {isHi
                ? "आधिकारिक सरकारी पोर्टल पर जाने से पहले हर जानकारी की जाँच करें।"
                : "Review every line before you visit the official government portal."}
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={onDownloadJson}
              className="inline-flex h-10 items-center gap-1.5 rounded-[7px] border border-[#CFC8B8] bg-[#FFFFFF] px-3.5 text-[12.5px] font-medium text-[#29352E] hover:bg-[#DCE5D9]/40"
            >
              <Download className="h-3.5 w-3.5" />
              {isHi ? "प्रति सहेजें" : "Save copy"}
            </button>
            <button
              type="button"
              onClick={onPrint}
              className="inline-flex h-10 items-center gap-1.5 rounded-[7px] bg-[#214B3B] px-4 text-[12.5px] font-medium text-[#FFFFFF] hover:bg-[#18382C]"
            >
              <Printer className="h-3.5 w-3.5" />
              {isHi ? "प्रिंट / PDF" : "Print / PDF"}
            </button>
          </div>
        </header>

        {/* Clear Mustard Notice */}
        <div className="no-print flex items-start gap-2.5 rounded-[8px] border border-[#E8C77D] bg-[#FDF3DD] px-4 py-3 text-[13px] text-[#6D4908]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {isHi ? (
              <>
                <strong>केवल आपकी समीक्षा के लिए ड्राफ्ट।</strong> यह सरकार को नहीं भेजा गया है और न ही यह आधिकारिक अनुमोदन है।
              </>
            ) : (
              <>
                <strong>Draft for your review only.</strong> Nothing here has been sent to the government, and this is not an official approval.
              </>
            )}
          </span>
        </div>

        {/* Printable white worksheet */}
        <div className="print-container rounded-[10px] border border-[#CFC8B8] bg-[#FFFFFF] p-6 sm:p-10">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#214B3B] pb-5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#843B21]">
                {isHi ? "अभ्यास प्रति — आधिकारिक नहीं" : "Practice Copy — Not Official"}
              </p>
              <h2 className="mt-1 font-serif text-[25px] font-medium leading-snug text-[#29352E]">
                {pw
                  ? pw.formName
                  : isHi
                  ? "आवेदन ड्राफ्ट — कुछ विवरण बाकी हैं"
                  : "Application draft — a few details left"}
              </h2>
              <p className="mt-0.5 text-[13px] text-[#5B665F]">
                {pw?.authority ?? pack.authority}
              </p>
            </div>
            <span className="rounded-[5px] border border-[#DFB39E] bg-[#F9ECE5] px-2.5 py-1 text-[11px] font-semibold text-[#843B21]">
              {isHi ? "केवल ड्राफ्ट" : "Draft Only"}
            </span>
          </div>

          {!evaluation.canDraftMockSubmission ? (
            <div className="py-12 text-center">
              <AlertTriangle className="mx-auto h-7 w-7 text-[#C87958]" />
              <p className="mt-3 font-serif text-[19px] font-medium text-[#29352E]">
                {isHi
                  ? "छोटी जाँच पूरी होने तक ड्राफ्ट रुका है"
                  : "Paused until a quick check is finished"}
              </p>
              <p className="mx-auto mt-1 max-w-md text-[13.5px] text-[#5B665F]">
                {pw
                  ? isHi
                    ? "पहले स्थानीय खाद्य सुरक्षा कार्यालय से एक विषय की पुष्टि आवश्यक है। सहायता डेस्क → अधिकारी से पूछें देखें।"
                    : "An item needs a quick confirmation with your local food safety office first. Check Help Desk → Needs Official Help."
                  : isHi
                  ? "सही फ़ॉर्म भरने के लिए अपने व्यवसाय की कुछ जानकारी बताएँ।"
                  : "Share a few details about your business so we can fill in the right form."}
              </p>
            </div>
          ) : (
            <div className="mt-8 space-y-8">
              {pw?.draftSections.map((sec) => (
                <section key={sec.title}>
                  <h3 className="border-b border-[#E2DDD0] pb-2 text-[12px] font-semibold text-[#214B3B]">
                    {sec.title}
                  </h3>
                  <dl className="divide-y divide-[#E2DDD0]/75">
                    {sec.fields.map((f) => {
                      const entry = f.factId ? facts[f.factId] : undefined;
                      const val =
                        f.fixedValue ??
                        (entry ? formatReadableValue(pack, f.factId ?? "", entry.value) : null);
                      const missing = !val || val === "Not provided";
                      return (
                        <div
                          key={f.key}
                          className="grid grid-cols-1 gap-1 py-3 text-[13.5px] sm:grid-cols-12 sm:gap-4"
                        >
                          <dt className="text-[#5B665F] sm:col-span-5">{f.label}</dt>
                          <dd
                            className={cn(
                              "font-medium tabular-nums sm:col-span-7",
                              missing
                                ? "text-[#6D4908]"
                                : entry?.ambiguous
                                ? "text-[#843B21]"
                                : "text-[#29352E]"
                            )}
                          >
                            {missing
                              ? isHi
                                ? "आवेदन से पहले आवश्यक"
                                : "Still needed before filing"
                              : val}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                </section>
              ))}
            </div>
          )}

          {evaluation.blockers.length > 0 && evaluation.canDraftMockSubmission && (
            <div className="mt-8 rounded-[7px] border-l-[3px] border-[#C87958] bg-[#F9ECE5] px-4 py-3 text-[13px] text-[#843B21]">
              <strong>{isHi ? "आधिकारिक आवेदन से पहले पूरे करें:" : "Arrange before official filing:"}</strong>{" "}
              {evaluation.blockers.map((b) => b.def.title).join(", ")}.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------- 4. BUSINESS DETAILS ---------------- */
export function AuditFactsView({
  pack,
  lang = "english",
  facts,
  conflicts,
  auditLog,
  onUpdateFact,
  onConfirmFact,
  onResolveConflict,
  onRequestClarification,
}: {
  pack: JourneyPack;
  lang?: "hinglish" | "english";
  facts: Record<string, FactEntry>;
  conflicts: FactConflict[];
  auditLog: AuditEvent[];
  onUpdateFact: (fieldId: string, value: FactValue) => void;
  onConfirmFact: (fieldId: string) => void;
  onResolveConflict: (id: string, acceptIncoming: boolean) => void;
  onRequestClarification: (id: string) => void;
}) {
  const isHi = lang !== "english";
  const openConflicts = conflicts.filter((c) => !c.resolved);
  const [draftInputs, setDraftInputs] = useState<Record<string, string>>({});

  const commitTextOrNumber = (fieldId: string, type: "string" | "number" | "string_array") => {
    const raw = (draftInputs[fieldId] ?? "").trim();
    if (!raw) return;
    if (type === "number") {
      const cleaned = Number(raw.replace(/[₹,\s]/g, ""));
      if (!Number.isFinite(cleaned) || cleaned < 0) return;
      onUpdateFact(fieldId, cleaned);
    } else if (type === "string_array") {
      onUpdateFact(
        fieldId,
        raw
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      );
    } else {
      onUpdateFact(fieldId, raw);
    }
    setDraftInputs((prev) => {
      const next = { ...prev };
      delete next[fieldId];
      return next;
    });
  };

  const groupedIds = new Set<string>();
  const sections: { id: string; title: string; description: string; fields: FactFieldDef[] }[] = [];

  for (const g of BUSINESS_FACT_GROUPS) {
    const fields = g.fieldIds
      .map((id) => pack.factFields.find((f) => f.id === id))
      .filter((f): f is FactFieldDef => Boolean(f));
    if (fields.length > 0) {
      fields.forEach((f) => groupedIds.add(f.id));
      sections.push({ id: g.id, title: g.title, description: g.description, fields });
    }
  }
  const extraFields = pack.factFields.filter((f) => !groupedIds.has(f.id));
  if (extraFields.length > 0) {
    sections.push({
      id: "additional",
      title: "Other details",
      description: "Additional items for this guide.",
      fields: extraFields,
    });
  }

  return (
    <div className="h-full min-w-0 overflow-x-hidden overflow-y-auto bg-[#F6F3EB] px-4 py-6 sm:px-8 sm:py-8">
      <div className="mx-auto min-w-0 max-w-4xl space-y-7">
        <header className="space-y-1.5">
          <h1 className="font-serif text-[28px] font-medium leading-tight tracking-tight text-[#29352E] sm:text-[34px]">
            {isHi ? "व्यवसाय विवरण" : "Business Details"}
          </h1>
          <p className="max-w-2xl text-[14.5px] leading-relaxed text-[#5B665F]">
            {isHi
              ? "यहाँ किसी भी उत्तर को बदलें — आपका अनुशंसित लाइसेंस और कागज़ों की सूची तुरंत अपडेट हो जाएगी।"
              : "Change any answer right here and your recommended licence and paper list update immediately."}
          </p>
        </header>

        <div className="flex flex-wrap gap-2 text-[12px]">
          <span className="rounded-[5px] bg-[#DCE5D9] px-2.5 py-1 font-medium text-[#214B3B]">
            {isHi ? "✓ आपने पुष्टि की" : "✓ Confirmed by you"}
          </span>
          <span className="rounded-[5px] bg-[#E6EEF2] px-2.5 py-1 font-medium text-[#35566B]">
            {isHi ? "दस्तावेज़ से पढ़ा गया" : "Read from a document"}
          </span>
          <span className="rounded-[5px] bg-[#EDE9DE] px-2.5 py-1 font-medium text-[#5B665F]">
            {isHi ? "चैट से दर्ज" : "Noted from chat"}
          </span>
          <span className="rounded-[5px] border border-[#E8C77D] bg-[#FDF3DD] px-2.5 py-1 font-medium text-[#6D4908]">
            {isHi ? "? पुष्टि आवश्यक" : "? Needs confirmation"}
          </span>
        </div>

        {/* Terracotta Mismatch / Conflict Panel */}
        {openConflicts.length > 0 && (
          <section className="rounded-[10px] border border-[#DFB39E] border-l-[5px] border-l-[#C87958] bg-[#F9ECE5] p-5">
            <h2 className="flex items-center gap-2 text-[14px] font-semibold text-[#843B21]">
              <AlertTriangle className="h-4 w-4" />
              {isHi
                ? `कृपया सही उत्तर चुनें (${openConflicts.length})`
                : `Please choose the correct answer (${openConflicts.length})`}
            </h2>
            <div className="mt-3 space-y-3">
              {openConflicts.map((c) => (
                <div
                  key={c.id}
                  className="space-y-3 rounded-[8px] border border-[#E3C1B0] bg-[#FFFFFF] p-4 text-[13px]"
                >
                  <p className="font-medium text-[#29352E]">{c.note}</p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-[6px] bg-[#F6F3EB] p-3">
                      <p className="text-[11px] font-semibold text-[#5B665F]">
                        {isHi ? "पिछला उत्तर" : "Earlier answer"}
                      </p>
                      <p className="mt-1 text-[15px] font-semibold tabular-nums text-[#214B3B]">
                        {formatFactValue(c.existingValue)}
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-[#6E7872]">
                        {c.existingSourceRef ?? c.existingProvenance}
                      </p>
                    </div>
                    <div className="rounded-[6px] bg-[#FDF3DD] p-3">
                      <p className="text-[11px] font-semibold text-[#6D4908]">
                        {isHi ? "नया मिला मान" : "Newer value found"}
                      </p>
                      <p className="mt-1 text-[15px] font-semibold tabular-nums text-[#29352E]">
                        {formatFactValue(c.incomingValue)}
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-[#6D4908]">
                        {c.incomingSourceRef ?? c.incomingProvenance}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onResolveConflict(c.id, false)}
                      className="rounded-[7px] border border-[#CFC8B8] bg-[#FFFFFF] px-3 py-1.5 text-[12.5px] font-medium text-[#29352E] hover:bg-[#F6F3EB]"
                    >
                      {isHi
                        ? `${formatFactValue(c.existingValue)} रखें`
                        : `Keep ${formatFactValue(c.existingValue)}`}
                    </button>
                    <button
                      type="button"
                      onClick={() => onResolveConflict(c.id, true)}
                      className="rounded-[7px] bg-[#214B3B] px-3 py-1.5 text-[12.5px] font-medium text-[#FFFFFF] hover:bg-[#18382C]"
                    >
                      {isHi
                        ? `${formatFactValue(c.incomingValue)} चुनें`
                        : `Use ${formatFactValue(c.incomingValue)}`}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestClarification(c.id)}
                      className="rounded-[7px] border border-[#E8C77D] bg-[#FDF3DD] px-3 py-1.5 text-[12.5px] font-medium text-[#6D4908] hover:bg-[#faebc9]"
                    >
                      {isHi ? "बाद में जाँचें" : "Check later"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 5 Friendly White Sections */}
        {sections.map((sec) => (
          <section
            key={sec.id}
            className="rounded-[10px] border border-[#E2DDD0] bg-[#FFFFFF] p-5 sm:p-6"
          >
            <div className="border-b border-[#E2DDD0] pb-3.5">
              <h2 className="font-serif text-[21px] font-medium text-[#29352E]">
                {isHi ? BUSINESS_FACT_GROUPS_HI[sec.id]?.title ?? sec.title : sec.title}
              </h2>
              <p className="mt-0.5 text-[13px] text-[#5B665F]">
                {isHi
                  ? BUSINESS_FACT_GROUPS_HI[sec.id]?.description ?? sec.description
                  : sec.description}
              </p>
            </div>

            <div className="divide-y divide-[#E2DDD0]/75">
              {sec.fields.map((field) => {
                const entry = facts[field.id];
                const inputId = `fact-input-${field.id}`;
                const verMeta = entry
                  ? (isHi ? VERIFICATION_LABEL_HI : VERIFICATION_LABEL)[
                      entry.verificationStatus ?? "UNVERIFIED"
                    ]
                  : null;

                return (
                  <div
                    key={field.id}
                    className="flex min-w-0 flex-col gap-2.5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <label
                          htmlFor={inputId}
                          className="text-[14px] font-medium text-[#29352E]"
                        >
                          {isHi ? field.hinglishLabel : field.label}
                        </label>
                        {verMeta && (
                          <span
                            className={cn(
                              "rounded-[4px] px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap",
                              verMeta.cls
                            )}
                          >
                            {verMeta.label}
                          </span>
                        )}
                      </div>
                      {entry && (
                        <p className="mt-0.5 text-[12px] text-[#6E7872]">
                          {(isHi ? FRIENDLY_PROVENANCE_HI : FRIENDLY_PROVENANCE_EN)[
                            entry.provenance
                          ] ?? (isHi ? "सहेजा गया" : "Saved")}
                          {entry.previousValue !== undefined
                            ? isHi
                              ? ` · पहले: ${formatReadableValue(pack, field.id, entry.previousValue)}`
                              : ` · changed from ${formatReadableValue(
                                  pack,
                                  field.id,
                                  entry.previousValue
                                )}`
                            : ""}
                        </p>
                      )}
                      {entry?.ambiguityReason && (
                        <p className="mt-0.5 text-[12px] text-[#843B21]">
                          {entry.ambiguityReason}
                        </p>
                      )}
                    </div>

                    <div className="flex w-full min-w-0 shrink-0 items-center gap-2 sm:w-auto">
                      {entry?.needsConfirmation && (
                        <button
                          type="button"
                          onClick={() => onConfirmFact(field.id)}
                          className="h-9 rounded-[6px] bg-[#E8B95F] px-2.5 text-[12px] font-semibold whitespace-nowrap text-[#29352E] hover:bg-[#dca845]"
                        >
                          {isHi ? "पुष्टि करें" : "Confirm"}
                        </button>
                      )}

                      {field.type === "boolean" ? (
                        <select
                          id={inputId}
                          name={field.id}
                          value={
                            entry?.value === true
                              ? "true"
                              : entry?.value === false
                              ? "false"
                              : ""
                          }
                          onChange={(e) => {
                            if (e.target.value !== "") {
                              onUpdateFact(field.id, e.target.value === "true");
                            }
                          }}
                          className="h-9 w-full rounded-[6px] border border-[#CFC8B8] bg-[#F6F3EB]/45 px-2.5 text-[13px] text-[#29352E] focus:border-[#214B3B] focus:bg-[#FFFFFF] sm:w-[260px]"
                        >
                          <option value="">{isHi ? "अभी नहीं बताया" : "Not answered yet"}</option>
                          <option value="true">{isHi ? "हाँ" : "Yes"}</option>
                          <option value="false">{isHi ? "नहीं" : "No"}</option>
                        </select>
                      ) : field.type === "enum" && field.options ? (
                        <select
                          id={inputId}
                          name={field.id}
                          value={entry?.value ? String(entry.value) : ""}
                          onChange={(e) => {
                            if (e.target.value) onUpdateFact(field.id, e.target.value);
                          }}
                          className="h-9 w-full min-w-0 rounded-[6px] border border-[#CFC8B8] bg-[#F6F3EB]/45 px-2.5 text-[13px] text-[#29352E] focus:border-[#214B3B] focus:bg-[#FFFFFF] sm:w-[260px]"
                        >
                          <option value="">{isHi ? "अभी नहीं बताया" : "Not answered yet"}</option>
                          {field.options.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {isHi ? opt.hinglishLabel : opt.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <form
                          className="flex w-full min-w-0 items-center gap-1.5 sm:w-auto"
                          onSubmit={(e) => {
                            e.preventDefault();
                            commitTextOrNumber(
                              field.id,
                              field.type as "string" | "number" | "string_array"
                            );
                          }}
                        >
                          <input
                            id={inputId}
                            name={field.id}
                            type={field.type === "number" ? "number" : "text"}
                            value={
                              draftInputs[field.id] !== undefined
                                ? draftInputs[field.id]
                                : entry?.value !== undefined && entry?.value !== null
                                ? String(entry.value)
                                : ""
                            }
                            onChange={(e) =>
                              setDraftInputs((prev) => ({
                                ...prev,
                                [field.id]: e.target.value,
                              }))
                            }
                            placeholder={
                              field.unit === "INR"
                                ? isHi
                                  ? "राशि ₹ में"
                                  : "Amount in ₹"
                                : isHi
                                ? "उत्तर लिखें"
                                : "Add answer"
                            }
                            className="h-9 w-full min-w-0 flex-1 rounded-[6px] border border-[#CFC8B8] bg-[#F6F3EB]/45 px-2.5 text-[13px] tabular-nums text-[#29352E] focus:border-[#214B3B] focus:bg-[#FFFFFF] sm:w-[260px] sm:flex-none"
                          />
                          {draftInputs[field.id] !== undefined && (
                            <button
                              type="submit"
                              className="h-9 rounded-[6px] bg-[#214B3B] px-3 text-[12px] font-medium text-[#FFFFFF] hover:bg-[#18382C]"
                            >
                              {isHi ? "सहेजें" : "Save"}
                            </button>
                          )}
                        </form>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}

        {/* Recent changes */}
        <section className="space-y-2.5">
          <h2 className="font-serif text-[20px] font-medium text-[#29352E]">
            {isHi
              ? `हाल के बदलाव (${auditLog.length})`
              : `Recent changes (${auditLog.length})`}
          </h2>
          <div className="divide-y divide-[#E2DDD0] rounded-[10px] border border-[#E2DDD0] bg-[#FFFFFF]">
            {auditLog.length === 0 ? (
              <p className="py-8 text-center text-[13px] text-[#6E7872]">
                {isHi
                  ? "आप जो भी बदलाव करेंगे, वे यहाँ दिखेंगे।"
                  : "Changes you make will show up here."}
              </p>
            ) : (
              [...auditLog].reverse().slice(0, 20).map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-2.5 text-[12.5px]"
                >
                  <div className="min-w-0 flex-1">
                    <span className="font-medium text-[#29352E]">{ev.summary}</span>
                    {(ev.before || ev.after) && (
                      <span className="ml-2 text-[#5B665F]">
                        {ev.before ?? "—"} → {ev.after ?? "—"}
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-[#6E7872]">
                    {new Date(ev.timestamp).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

/* ---------------- 5. NEEDS OFFICIAL HELP ---------------- */
export function EscalationsView({
  pack,
  lang,
  evaluation,
  onOpenSource,
}: {
  pack: JourneyPack;
  lang: "hinglish" | "english";
  evaluation: PathwayEvaluation;
  onOpenSource: (id: string) => void;
}) {
  const isHi = lang !== "english";
  const triggered = evaluation.escalations.filter((e) => e.triggered);

  return (
    <div className="h-full overflow-y-auto bg-[#F6F3EB] px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="space-y-1">
          <h2 className="font-serif text-[24px] font-medium text-[#29352E]">
            {isHi ? "अधिकारी से पुष्टि आवश्यक" : "Needs Official Help"}
          </h2>
          <p className="text-[14px] text-[#5B665F]">
            {isHi
              ? "कुछ मामलों की पुष्टि सीधे अपने स्थानीय खाद्य सुरक्षा कार्यालय से करना सुरक्षित रहता है। ये सवाल अपने साथ रखें।"
              : "Some decisions are safer to confirm directly with your local food safety office. Bring these questions with you."}
          </p>
        </div>

        {triggered.length === 0 ? (
          <div className="rounded-[10px] border border-[#AABBA8] bg-[#FFFFFF] px-6 py-12 text-center">
            <AllClearMotif className="mx-auto h-14 w-14" />
            <p className="mt-3 font-serif text-[20px] font-medium text-[#29352E]">
              {isHi
                ? "अब तक सब कुछ स्पष्ट और सीधा दिख रहा है"
                : "Everything looks straightforward so far"}
            </p>
            <p className="mx-auto mt-1 max-w-md text-[13.5px] text-[#5B665F]">
              {isHi
                ? "यदि किसी बात के लिए अधिकारी की पुष्टि ज़रूरी होगी, तो वह सवालों सहित यहाँ दिखेगी।"
                : "If anything needs special confirmation from an officer, we’ll place it calmly right here with ready questions to ask."}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {triggered.map((esc) => (
              <article
                key={esc.def.id}
                className={cn(
                  "space-y-4 rounded-[10px] border border-l-[5px] bg-[#FFFFFF] p-5 sm:p-6",
                  esc.def.severity === "critical"
                    ? "border-[#DFB39E] border-l-[#C87958]"
                    : "border-[#E8C77D] border-l-[#E8B95F]"
                )}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span
                      className={cn(
                        "inline-block rounded-[4px] px-2 py-0.5 text-[11px] font-semibold",
                        esc.def.severity === "critical"
                          ? "bg-[#F9ECE5] text-[#843B21]"
                          : "bg-[#FDF3DD] text-[#6D4908]"
                      )}
                    >
                      {esc.def.severity === "critical"
                        ? isHi
                          ? "! महत्वपूर्ण जाँच"
                          : "! Important check"
                        : isHi
                        ? "◔ पुष्टि करने योग्य"
                        : "◔ Worth confirming"}
                    </span>
                    <h3 className="mt-2 font-serif text-[20px] font-medium text-[#29352E]">
                      {esc.def.title}
                    </h3>
                  </div>
                  <span className="text-[12.5px] text-[#5B665F]">
                    {isHi ? "संपर्क: " : "Ask: "}
                    {esc.def.authorityBody}
                  </span>
                </div>

                <p className="text-[14px] leading-relaxed text-[#29352E]">
                  {isHi ? esc.def.reasonHinglish : esc.def.reasonEnglish}
                </p>

                <div className="rounded-[8px] bg-[#F6F3EB] px-4 py-3.5">
                  <p className="text-[12px] font-semibold text-[#214B3B]">
                    {isHi
                      ? "अधिकारी से पूछे जाने वाले सवाल"
                      : "Questions you can ask the officer"}
                  </p>
                  <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-[13.5px] text-[#29352E]">
                    {esc.def.questionsForAuthority.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ol>
                </div>

                <div className="flex flex-wrap gap-x-5 gap-y-2">
                  {esc.def.sourceIds.map((sid) => (
                    <button
                      key={sid}
                      type="button"
                      onClick={() => onOpenSource(sid)}
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-[#214B3B] underline decoration-[#AABBA8] underline-offset-4 hover:decoration-[#214B3B]"
                    >
                      <BookOpen strokeWidth={1.6} className="h-3.5 w-3.5 shrink-0" />
                      <span>{friendlySourceTitle(pack, sid)}</span>
                    </button>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
