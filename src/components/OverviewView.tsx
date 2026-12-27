"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  CircleHelp,
  Mic,
} from "lucide-react";
import type {
  DemoScenario,
  DemoScenarioStep,
  FactConflict,
  FactEntry,
  FactValue,
  JourneyPack,
  PathwayDiff,
  PathwayEvaluation,
} from "@/types/pack";
import type { NavSection } from "./AppSidebar";
import { SpiceJarMotif } from "./EditorialMotifs";
import { cn, formatFactValue } from "@/lib/utils";

interface OverviewViewProps {
  pack: JourneyPack;
  lang: "hinglish" | "english";
  facts: Record<string, FactEntry>;
  conflicts: FactConflict[];
  evaluation: PathwayEvaluation;
  lastDiff: PathwayDiff | null;
  onNavigate: (section: NavSection) => void;
  onOpenHelpDesk: () => void;
  onSendQuickPrompt: (text: string) => void;
  onUpdateFact: (fieldId: string, value: FactValue) => void;
  onRunScenarioStep: (scenario: DemoScenario, step: DemoScenarioStep) => void;
  onOpenSource: (sourceId: string) => void;
  onOpenExport: (tab: "pack" | "draft" | "escalation") => void;
}

const STARTER_CHIPS_EN = [
  "I make homemade pickles in Jaipur and sell around ₹25 lakh a year.",
  "I run a home bakery in Pune with ₹45 lakh yearly sales.",
  "I sell packaged snacks on Amazon from my rented kitchen.",
];

const STARTER_CHIPS_HI = [
  "मैं जयपुर में घर का बना अचार बेचती हूँ, सालाना बिक्री लगभग ₹25 लाख है।",
  "मेरी पुणे में होम बेकरी है और सालाना टर्नओवर ₹45 लाख है।",
  "मैं किराए के किचन से Amazon पर पैकेज्ड नमकीन बेचती हूँ।",
];

function humanBusinessType(
  pack: JourneyPack,
  entry: FactEntry | undefined,
  isHi: boolean
): string | null {
  if (!entry || typeof entry.value !== "string") return null;
  const def = pack.factFields.find((f) => f.id === "kind_of_business");
  const opt = def?.options?.find((o) => o.value === entry.value);
  return opt ? (isHi ? opt.hinglishLabel : opt.label) : entry.value;
}

function humanTierReason(
  pack: JourneyPack,
  reason: string,
  matched: boolean | "unknown" | undefined,
  isHi: boolean
): string {
  if (matched === true) {
    return isHi
      ? "आपकी दी हुई जानकारी से मेल खाता है।"
      : "Matches the business details you shared.";
  }
  if (matched === false) {
    return isHi
      ? "आपकी वर्तमान जानकारी पर लागू नहीं होता।"
      : "Doesn’t apply to your current business details.";
  }
  const missMatch = reason.match(/missing:\s*([^)]+)/i);
  if (missMatch) {
    const labels = missMatch[1]
      .split(",")
      .map((s) => s.trim())
      .map((id) => {
        const f = pack.factFields.find((ff) => ff.id === id);
        return isHi
          ? f?.hinglishLabel ?? id.replace(/_/g, " ")
          : f?.label ?? id.replace(/_/g, " ");
      })
      .join(", ");
    return isHi
      ? `एक जानकारी बाकी है: ${labels}।`
      : `Waiting on one detail: ${labels}.`;
  }
  if (isHi) {
    return "आपकी एक जानकारी की पुष्टि बाकी है।";
  }
  return reason
    .replace(/deterministically\s*/gi, "")
    .replace(/Trigger condition\s*/gi, "Doesn’t apply — ")
    .replace(/All trigger conditions satisfied\.?/gi, "Matches your business details.");
}

export function OverviewView({
  pack,
  lang,
  facts,
  conflicts,
  evaluation,
  lastDiff,
  onNavigate,
  onOpenHelpDesk,
  onSendQuickPrompt,
  onUpdateFact,
  onRunScenarioStep,
  onOpenSource,
  onOpenExport,
}: OverviewViewProps) {
  const isHi = lang !== "english";
  const [quickText, setQuickText] = useState("");
  const [showWhyLicence, setShowWhyLicence] = useState(false);
  const pw = evaluation.determinedPathway;
  const openConflicts = conflicts.filter((c) => !c.resolved);
  const triggeredEsc = evaluation.escalations.filter((e) => e.triggered);
  const factCount = Object.keys(facts).length;
  const hasAnyFacts = factCount > 0;
  const businessName = facts.business_name?.value ? String(facts.business_name.value) : null;
  const ownerName = facts.owner_name?.value ? String(facts.owner_name.value) : null;
  const businessType = humanBusinessType(pack, facts.kind_of_business, isHi);
  const turnover = facts.annual_turnover_inr
    ? formatFactValue(facts.annual_turnover_inr.value, "INR")
    : null;
  const stateName = facts.state_name?.value ? String(facts.state_name.value) : null;
  const cityName = facts.city_name?.value ? String(facts.city_name.value) : null;
  const location = [cityName, stateName].filter(Boolean).join(", ") || null;
  const activeScenario = pack.scenarios[0];
  const docsMissing = Math.max(0, evaluation.counts.docsRequired - evaluation.counts.docsUploaded);

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = quickText.trim();
    if (!t) return;
    setQuickText("");
    onSendQuickPrompt(t);
  };

  const journeySteps: {
    id: NavSection;
    num: number;
    label: string;
    state: "done" | "now" | "pending" | "todo";
  }[] = [
    {
      id: "business",
      num: 1,
      label: isHi ? "आपके बारे में" : "About you",
      state:
        openConflicts.length > 0 || evaluation.lowConfidenceFacts.length > 0
          ? "pending"
          : factCount >= 4
          ? "done"
          : "now",
    },
    {
      id: "requirements",
      num: 2,
      label: isHi ? "आपका लाइसेंस" : "Your licence",
      state: pw ? "done" : hasAnyFacts ? "pending" : "todo",
    },
    {
      id: "documents",
      num: 3,
      label: isHi ? "आपके कागज़" : "Your papers",
      state:
        pw && evaluation.counts.docsRequired > 0 && docsMissing === 0
          ? "done"
          : pw
          ? "now"
          : "todo",
    },
    {
      id: "application",
      num: 4,
      label: isHi ? "अभ्यास फ़ॉर्म" : "Practice form",
      state:
        pw && evaluation.canDraftMockSubmission && docsMissing === 0
          ? "done"
          : "todo",
    },
  ];

  const nextActions: {
    id: string;
    title: string;
    detail: string;
    cta: string;
    tone: "sage" | "mustard" | "terracotta" | "forest";
    symbol: string;
    onClick: () => void;
  }[] = [];

  if (openConflicts.length > 0) {
    nextActions.push({
      id: "conflicts",
      title: isHi
        ? `${openConflicts.length} असमान जानकारी में सही चुनें`
        : `Pick the right detail for ${openConflicts.length} mismatch${openConflicts.length > 1 ? "es" : ""}`,
      detail: isHi
        ? "दो उत्तर मेल नहीं खा रहे। कुछ भी बदला नहीं गया — सही विकल्प चुनें।"
        : "Two answers didn't match. Nothing was changed—choose which one is correct.",
      cta: isHi ? "अभी सुधारें" : "Fix now",
      tone: "terracotta",
      symbol: "!",
      onClick: () => onNavigate("business"),
    });
  }

  if (evaluation.lowConfidenceFacts.length > 0) {
    nextActions.push({
      id: "low_conf",
      title: isHi
        ? `${evaluation.lowConfidenceFacts.length} अस्पष्ट जानकारी की पुष्टि करें`
        : `Confirm ${evaluation.lowConfidenceFacts.length} unclear detail${evaluation.lowConfidenceFacts.length > 1 ? "s" : ""}`,
      detail: isHi
        ? "आपकी पुष्टि तक इन्हें निर्णय से बाहर रखा गया है।"
        : "We held these back until you tell us they look right.",
      cta: isHi ? "पुष्टि करें" : "Confirm",
      tone: "mustard",
      symbol: "?",
      onClick: () => onNavigate("business"),
    });
  }

  if (triggeredEsc.length > 0) {
    nextActions.push({
      id: "escalations",
      title: isHi
        ? `${triggeredEsc.length} विषय के बारे में अधिकारी से पूछें`
        : `Ask your food safety office about ${triggeredEsc.length} item${triggeredEsc.length > 1 ? "s" : ""}`,
      detail: triggeredEsc[0].def.title,
      cta: isHi ? "सवाल देखें" : "See questions",
      tone: triggeredEsc.some((e) => e.def.severity === "critical") ? "terracotta" : "mustard",
      symbol: "?",
      onClick: () => onNavigate("help"),
    });
  }

  if (evaluation.blockers.length > 0) {
    nextActions.push({
      id: "blockers",
      title: isHi
        ? `${evaluation.blockers.length} आवश्यक कागज़ तैयार करें`
        : `Arrange ${evaluation.blockers.length} missing item${evaluation.blockers.length > 1 ? "s" : ""}`,
      detail: evaluation.blockers.map((b) => b.def.title).join(", "),
      cta: isHi ? "सूची देखें" : "See checklist",
      tone: "terracotta",
      symbol: "!",
      onClick: () => onNavigate("requirements"),
    });
  }

  if (pw && docsMissing > 0) {
    nextActions.push({
      id: "docs",
      title: isHi
        ? `आवेदन के लिए ${docsMissing} कागज़ तैयार करें`
        : `Prepare ${docsMissing} paper${docsMissing > 1 ? "s" : ""} for your application`,
      detail: isHi
        ? `${evaluation.counts.docsRequired} में से ${evaluation.counts.docsUploaded} आवश्यक कागज़ तैयार चिह्नित हैं।`
        : `${evaluation.counts.docsUploaded} of ${evaluation.counts.docsRequired} required papers are already marked ready.`,
      cta: isHi ? "कागज़ खोलें" : "Open papers",
      tone: "forest",
      symbol: "→",
      onClick: () => onNavigate("documents"),
    });
  }

  if (pw && evaluation.canDraftMockSubmission) {
    nextActions.push({
      id: "preview",
      title: isHi ? "अपने अभ्यास आवेदन की जाँच करें" : "Check your practice application",
      detail: isHi
        ? `पोर्टल पर जाने से पहले ${pw.formName} के लिए ड्राफ्ट देखें और प्रिंट करें।`
        : `Ready to print and review for ${pw.formName} before visiting the portal.`,
      cta: isHi ? "ड्राफ्ट देखें" : "Open draft",
      tone: "sage",
      symbol: "✓",
      onClick: () => onNavigate("application"),
    });
  }

  const topThreeActions = nextActions.slice(0, 3);

  // Fresh onboarding home
  if (!hasAnyFacts) {
    return (
      <div className="h-full overflow-y-auto bg-[#F6F3EB]">
        <div className="mx-auto max-w-[960px] px-4 py-7 sm:px-8 sm:py-10">
          <section className="grid grid-cols-1 overflow-hidden rounded-[12px] border border-[#E2DDD0] bg-[#FFFFFF] md:grid-cols-12">
            <div className="flex flex-col justify-center border-t-[4px] border-t-[#214B3B] p-6 sm:p-9 md:col-span-7 md:border-l-[5px] md:border-t-0 md:border-l-[#214B3B]">
              <div className="mb-4 flex items-center gap-2.5">
                <SpiceJarMotif className="h-10 w-10 shrink-0" />
                <span className="text-[12px] font-medium text-[#843B21]">
                  {isHi
                    ? "भारतीय होम किचन, बेकरी और फ़ूड ब्रांड के लिए"
                    : "Made for Indian kitchens, bakeries & food brands"}
                </span>
              </div>
              <h1 className="font-serif text-[30px] font-medium leading-[1.2] tracking-[-0.015em] text-[#29352E] sm:text-[38px]">
                {isHi
                  ? "अपने फ़ूड बिज़नेस के लिए सही लाइसेंस समझें।"
                  : "Know exactly which food licence you need."}
              </h1>
              <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-[#5B665F]">
                {isHi
                  ? "आसान भाषा में बताएँ आप क्या बनाते या बेचते हैं। हम बताएँगे कौन-सा FSSAI लाइसेंस लगता है, कौन-से कागज़ चाहिए, और अगला कदम क्या है।"
                  : "Tell us what food you make or sell, in plain English or Hindi. We’ll show which FSSAI licence fits, which papers to arrange, and what to do next."}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onOpenHelpDesk}
                  className="inline-flex h-11 items-center gap-2 rounded-[8px] bg-[#214B3B] px-5 text-[13.5px] font-medium text-[#FFFFFF] transition hover:bg-[#18382C]"
                >
                  {isHi ? "मेरा आकलन शुरू करें" : "Start my assessment"}
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("business")}
                  className="inline-flex h-11 items-center rounded-[8px] border border-[#CFC8B8] bg-[#F6F3EB] px-4 text-[13.5px] font-medium text-[#29352E] transition hover:bg-[#DCE5D9]/70"
                >
                  {isHi ? "विवरण खुद भरें" : "Fill details myself"}
                </button>
              </div>
            </div>

            <div className="relative min-h-[220px] bg-[#DCE5D9]/30 md:col-span-5">
              <img
                src="/images/hero-msme-owner.jpg"
                alt={
                  isHi
                    ? "अपने किचन में स्नैक्स पैक करती हुई फ़ूड बिज़नेस संचालिका"
                    : "Woman running a homemade snack business packing pouches in her bright kitchen"
                }
                className="h-full w-full object-cover object-top"
              />
            </div>
          </section>

          <section className="mt-7 rounded-[12px] border border-[#E8C77D] bg-[#FDF3DD] p-5 sm:p-6">
            <label
              htmlFor="overview-quick-input"
              className="font-serif text-[19px] font-medium text-[#29352E]"
            >
              {isHi
                ? "अपने फ़ूड बिज़नेस के बारे में एक वाक्य में बताएँ"
                : "Tell us about your food business in one sentence"}
            </label>
            <p className="mt-0.5 text-[13px] text-[#6D4908]">
              {isHi
                ? "लिखें, नीचे दिया उदाहरण चुनें, या सहायता डेस्क पर माइक से बोलें।"
                : "Type, tap an example below, or use the microphone on Help Desk."}
            </p>
            <form
              onSubmit={handleQuickSubmit}
              className="mt-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center"
            >
              <input
                id="overview-quick-input"
                name="quick_business_intro"
                type="text"
                value={quickText}
                onChange={(e) => setQuickText(e.target.value)}
                placeholder={
                  isHi
                    ? "उदाहरण: मेरा नाम कविता है। मैं जयपुर में घर से नमकीन बनाती हूँ।"
                    : "Example: My name is Kavita. I make homemade snacks in Jaipur."
                }
                className="h-11 min-w-0 flex-1 rounded-[8px] border border-[#D8B970] bg-[#FFFFFF] px-3.5 text-[14px] text-[#29352E] placeholder:text-[#6E7872] focus:border-[#214B3B]"
              />
              <button
                type="submit"
                disabled={!quickText.trim()}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-[8px] bg-[#214B3B] px-5 text-[13.5px] font-medium text-[#FFFFFF] transition hover:bg-[#18382C] disabled:opacity-40"
              >
                {isHi ? "आगे बढ़ें" : "Continue"}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onOpenHelpDesk}
                aria-label={isHi ? "माइक से बोलें" : "Speak using microphone"}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-[8px] border border-[#CFC8B8] bg-[#FFFFFF] px-3.5 text-[13px] font-medium text-[#214B3B] transition hover:bg-[#DCE5D9]/50"
              >
                <Mic strokeWidth={1.7} className="h-4 w-4" />
                <span className="sm:hidden">{isHi ? "बोलकर बताएँ" : "Speak instead"}</span>
              </button>
            </form>

            <div className="mt-3 flex flex-wrap gap-2">
              {(isHi ? STARTER_CHIPS_HI : STARTER_CHIPS_EN).map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => onSendQuickPrompt(chip)}
                  className="rounded-[6px] border border-[#E2C27A] bg-[#FFFFFF]/85 px-2.5 py-1.5 text-left text-[12px] text-[#29352E] transition hover:border-[#214B3B] hover:bg-[#FFFFFF]"
                >
                  “{chip}”
                </button>
              ))}
            </div>
          </section>

          <section className="mt-8 grid grid-cols-1 gap-6 border-b border-[#E2DDD0] pb-8 sm:grid-cols-3">
            <div className="border-t-2 border-[#214B3B] pt-3">
              <p className="text-[12px] font-semibold text-[#214B3B]">
                {isHi ? "1 · बताएँ आप क्या बनाते हैं" : "1 · Share what you make"}
              </p>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#5B665F]">
                {isHi
                  ? "हिंदी या English में बोलकर या लिखकर बताएँ। आप कोई पुराना कागज़ या लेबल फ़ोटो भी अपलोड कर सकते हैं।"
                  : "Speak or type naturally in English or Hindi. You can also upload an existing paper or product label."}
              </p>
            </div>
            <div className="border-t-2 border-[#E8B95F] pt-3">
              <p className="text-[12px] font-semibold text-[#6D4908]">
                {isHi ? "2 · समझें क्या लागू होता है" : "2 · Understand what applies"}
              </p>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#5B665F]">
                {isHi
                  ? "हम हर ज़रूरत को सरल भाषा में समझाते हैं और कोई बात अधूरी हो तो एक छोटा सवाल पूछते हैं।"
                  : "We explain every requirement in plain language and ask one simple question when anything is unclear."}
              </p>
            </div>
            <div className="border-t-2 border-[#C87958] pt-3">
              <p className="text-[12px] font-semibold text-[#843B21]">
                {isHi ? "3 · आवेदन से पहले तैयार हों" : "3 · Get ready before applying"}
              </p>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#5B665F]">
                {isHi
                  ? "अपने कागज़ पूरे करें, अंतर सुधारें, और FoSCoS पोर्टल पर जाने से पहले साफ़ ड्राफ्ट प्रिंट करें।"
                  : "Tick off your papers, fix any mismatches, and print a clear practice draft before visiting FoSCoS."}
              </p>
            </div>
          </section>

          {activeScenario?.steps[0] && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-5 text-[13.5px]">
              <p className="text-[#5B665F]">
                {isHi
                  ? "पहले देखना चाहते हैं? जयपुर के एक घर के नमकीन व्यवसाय का उदाहरण आज़माएँ।"
                  : "Just exploring? Walk through a real Jaipur homemade-snack example."}
              </p>
              <button
                type="button"
                onClick={() => onRunScenarioStep(activeScenario, activeScenario.steps[0])}
                className="inline-flex items-center gap-1 font-medium text-[#214B3B] underline decoration-[#AABBA8] underline-offset-4 transition hover:decoration-[#214B3B]"
              >
                {isHi
                  ? `${activeScenario.initialBusinessName} आज़माएँ`
                  : `Try ${activeScenario.initialBusinessName}`}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Populated Business Home
  const heroBorderCls =
    evaluation.pathwayConfidence === "escalated"
      ? "border-l-[#C87958]"
      : evaluation.pathwayConfidence === "confirmed" || pw
      ? "border-l-[#214B3B]"
      : "border-l-[#E8B95F]";

  const statusPill =
    evaluation.pathwayConfidence === "confirmed"
      ? {
          label: isHi ? "आपके व्यवसाय से स्पष्ट मिलान" : "Clear match for your business",
          cls: "bg-[#DCE5D9] text-[#214B3B]",
          glyph: "✓",
        }
      : evaluation.pathwayConfidence === "provisional"
      ? {
          label: isHi ? "संभावित मिलान — कुछ विवरण बाकी" : "Likely match — a few details left",
          cls: "bg-[#FDF3DD] text-[#6D4908]",
          glyph: "◔",
        }
      : evaluation.pathwayConfidence === "escalated"
      ? {
          label: isHi ? "पहले अधिकारी से पुष्टि करना बेहतर होगा" : "Worth checking with an officer first",
          cls: "bg-[#F9ECE5] text-[#843B21]",
          glyph: "!",
        }
      : {
          label: isHi ? "बस कुछ विवरण बाकी हैं" : "Just a few details left",
          cls: "bg-[#FDF3DD] text-[#6D4908]",
          glyph: "?",
        };

  return (
    <div className="h-full overflow-y-auto bg-[#F6F3EB]">
      <div className="mx-auto max-w-[960px] space-y-6 px-4 py-6 sm:px-8 sm:py-8">
        <nav
          aria-label={isHi ? "आपकी तैयारी की प्रगति" : "Your preparation progress"}
          className="grid grid-cols-2 gap-2 sm:grid-cols-4"
        >
          {journeySteps.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => onNavigate(st.id)}
              className={cn(
                "flex items-center justify-between gap-2 rounded-[8px] px-3 py-2.5 text-left text-[12.5px] font-medium transition",
                st.state === "done" && "bg-[#DCE5D9] text-[#214B3B] hover:bg-[#cdd9ca]",
                st.state === "now" && "bg-[#214B3B] text-[#FFFFFF] hover:bg-[#18382C]",
                st.state === "pending" &&
                  "border border-[#E8C77D] bg-[#FDF3DD] text-[#6D4908] hover:bg-[#faebc9]",
                st.state === "todo" &&
                  "border border-[#E2DDD0] bg-[#FFFFFF]/70 text-[#5B665F] hover:bg-[#FFFFFF]"
              )}
            >
              <span className="truncate">
                {st.state === "done" ? "✓ " : `${st.num}. `}
                {st.label}
              </span>
              {st.state === "pending" && <span aria-hidden="true">?</span>}
            </button>
          ))}
        </nav>

        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <img
              src="/images/hero-msme-owner.jpg"
              alt={isHi ? "स्नैक्स पैक करती फ़ूड बिज़नेस संचालिका" : "Food business owner preparing snack packets"}
              className="hidden h-[72px] w-[104px] shrink-0 rounded-[8px] border border-[#E2DDD0] object-cover object-top sm:block"
            />
            <div className="min-w-0">
              <h1 className="truncate font-serif text-[28px] font-medium leading-tight tracking-[-0.015em] text-[#29352E] sm:text-[32px]">
                {businessName ?? (isHi ? "आपका फ़ूड बिज़नेस" : "Your food business")}
              </h1>
              <p className="mt-1 text-[13.5px] text-[#5B665F]">
                {[
                  ownerName ? ownerName : null,
                  businessType,
                  location,
                  turnover ? (isHi ? `${turnover} / वर्ष` : `${turnover} / year`) : null,
                ]
                  .filter(Boolean)
                  .join(" · ") ||
                  (isHi
                    ? "अपनी गाइड को सटीक बनाने के लिए कुछ जानकारी जोड़ें।"
                    : "Add a few details to personalize your guidance.")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("business")}
            className="shrink-0 text-[13px] font-medium text-[#214B3B] underline decoration-[#AABBA8] underline-offset-4 hover:decoration-[#214B3B]"
          >
            {isHi ? "अपना विवरण बदलें" : "Edit my details"}
          </button>
        </header>

        <section
          className={cn(
            "animate-reveal rounded-[10px] border border-[#E2DDD0] border-l-[5px] bg-[#FFFFFF] p-5 sm:p-7",
            heroBorderCls
          )}
        >
          <div className="grid grid-cols-1 gap-7 md:grid-cols-12">
            <div className="md:col-span-7">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[5px] px-2.5 py-1 text-[12px] font-semibold",
                  statusPill.cls
                )}
              >
                <span aria-hidden="true">{statusPill.glyph}</span>
                {statusPill.label}
              </span>

              <h2 className="mt-3 font-serif text-[26px] font-medium leading-snug text-[#29352E] sm:text-[30px]">
                {pw
                  ? pw.label
                  : isHi
                  ? "सही लाइसेंस बताने के लिए बस कुछ विवरण बाकी हैं।"
                  : "Just a few details left before we can recommend your licence."}
              </h2>
              <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-[#5B665F]">
                {pw
                  ? (isHi ? pw.summaryHinglish : pw.summaryEnglish).replace(/\*\*/g, "")
                  : isHi
                  ? "कोई ज़रूरी जानकारी अधूरी हो तो हम अंदाज़ा नहीं लगाते। सही मिलान देखने के लिए नीचे दिए सवाल का उत्तर दें।"
                  : "We won’t guess when something important is missing. Answer the highlighted question below to see your exact match."}
              </p>

              {lastDiff && lastDiff.fromPathwayId !== lastDiff.toPathwayId && (
                <div className="mt-4 flex items-start gap-2.5 rounded-[6px] border-l-[3px] border-[#C87958] bg-[#F9ECE5] px-3.5 py-2.5 text-[13px] text-[#843B21]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    {isHi ? (
                      <>
                        <strong>आपके पिछले बदलाव के बाद अपडेट हुआ:</strong>{" "}
                        <strong>{lastDiff.fromPathwayLabel}</strong> से{" "}
                        <strong>{lastDiff.toPathwayLabel}</strong>
                        {lastDiff.newlyRequiredDocs.length > 0 &&
                          ` (${lastDiff.newlyRequiredDocs.length} नए कागज़ जुड़े)`}
                        ।
                      </>
                    ) : (
                      <>
                        <strong>Updated after your last change:</strong> moved from{" "}
                        <strong>{lastDiff.fromPathwayLabel}</strong> to{" "}
                        <strong>{lastDiff.toPathwayLabel}</strong>
                        {lastDiff.newlyRequiredDocs.length > 0 &&
                          ` (${lastDiff.newlyRequiredDocs.length} new paper${
                            lastDiff.newlyRequiredDocs.length > 1 ? "s" : ""
                          } added)`}
                        .
                      </>
                    )}
                  </span>
                </div>
              )}

              <div className="mt-5 flex flex-wrap items-center gap-3.5 text-[13px]">
                <button
                  type="button"
                  onClick={() => onNavigate("requirements")}
                  className="inline-flex h-10 items-center gap-1.5 rounded-[7px] bg-[#214B3B] px-4 font-medium text-[#FFFFFF] transition hover:bg-[#18382C]"
                >
                  {isHi ? "देखें क्या ज़रूरी है" : "See what you need"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowWhyLicence((v) => !v)}
                  className="inline-flex items-center gap-1 font-medium text-[#214B3B] underline decoration-[#AABBA8] underline-offset-4 hover:decoration-[#214B3B]"
                >
                  {showWhyLicence ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                  {isHi ? "यह लाइसेंस क्यों?" : "Why this licence?"}
                </button>
                {pw?.sourceIds[0] && (
                  <button
                    type="button"
                    onClick={() => onOpenSource(pw.sourceIds[0])}
                    className="inline-flex items-center gap-1 text-[#5B665F] hover:text-[#214B3B]"
                  >
                    <BookOpen strokeWidth={1.6} className="h-3.5 w-3.5" />
                    {isHi ? "नियम पढ़ें" : "Read rule"}
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-col justify-between gap-4 border-t border-[#E2DDD0] pt-5 md:col-span-5 md:border-l md:border-t-0 md:pl-7 md:pt-0">
              <div>
                <div className="flex items-baseline justify-between">
                  <span className="text-[12.5px] font-medium text-[#5B665F]">
                    {isHi ? "आपकी तैयारी कितनी है?" : "How ready are you?"}
                  </span>
                  <span className="font-serif text-[26px] font-medium tabular-nums text-[#214B3B]">
                    {evaluation.readinessScore}%
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#ECE7DB]">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-300",
                      evaluation.readinessScore >= 80
                        ? "bg-[#214B3B]"
                        : evaluation.readinessScore >= 50
                        ? "bg-[#E8B95F]"
                        : "bg-[#C87958]"
                    )}
                    style={{ width: `${evaluation.readinessScore}%` }}
                  />
                </div>
                <p className="mt-2 text-[12.5px] text-[#5B665F]">
                  {isHi
                    ? `${evaluation.counts.docsRequired} में से ${evaluation.counts.docsUploaded} कागज़ तैयार`
                    : `${evaluation.counts.docsUploaded} of ${evaluation.counts.docsRequired} papers marked ready`}
                  {evaluation.blockers.length > 0 &&
                    (isHi
                      ? ` · ${evaluation.blockers.length} आइटम बाकी`
                      : ` · ${evaluation.blockers.length} item${
                          evaluation.blockers.length > 1 ? "s" : ""
                        } still missing`)}
                </p>
              </div>

              {pw && (
                <dl className="divide-y divide-[#E2DDD0]/80 border-t border-[#E2DDD0] text-[12.5px]">
                  <div className="flex justify-between gap-3 py-2">
                    <dt className="shrink-0 whitespace-nowrap text-[#6E7872]">
                      {isHi ? "आवेदन फ़ॉर्म" : "Application form"}
                    </dt>
                    <dd className="text-right font-medium text-[#29352E]">{pw.formName}</dd>
                  </div>
                  <div className="flex justify-between gap-3 py-2">
                    <dt className="shrink-0 whitespace-nowrap text-[#6E7872]">
                      {isHi ? "सामान्य शुल्क" : "Typical fee"}
                    </dt>
                    <dd className="text-right font-medium tabular-nums text-[#29352E]">
                      {pw.feeGuide.split("(")[0].trim()}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3 py-2">
                    <dt className="shrink-0 whitespace-nowrap text-[#6E7872]">
                      {isHi ? "वैधता" : "Validity"}
                    </dt>
                    <dd className="text-right font-medium text-[#29352E]">
                      {pw.validity.split("(")[0].trim()}
                    </dd>
                  </div>
                </dl>
              )}
            </div>
          </div>

          {showWhyLicence && (
            <div className="animate-reveal mt-6 border-t border-[#E2DDD0] pt-5">
              <p className="text-[13px] font-semibold text-[#29352E]">
                {isHi
                  ? "हमने आपके लिए हर लाइसेंस विकल्प कैसे जाँचा"
                  : "How we checked each licence option for you"}
              </p>
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {evaluation.pathwayTrace.map((t) => {
                  const selected = evaluation.determinedPathway?.id === t.pathwayId;
                  return (
                    <div
                      key={t.pathwayId}
                      className={cn(
                        "rounded-[8px] border p-3.5 text-[12.5px]",
                        selected
                          ? "border-[#214B3B] bg-[#DCE5D9]/50"
                          : t.result === undefined
                          ? "border-[#E8C77D] bg-[#FDF3DD]/65"
                          : "border-[#E2DDD0] bg-[#F6F3EB]/60"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#29352E]">{t.label}</span>
                        <span
                          className={cn(
                            "text-[11px] font-semibold",
                            selected
                              ? "text-[#214B3B]"
                              : t.result === undefined
                              ? "text-[#6D4908]"
                              : "text-[#6E7872]"
                          )}
                        >
                          {selected
                            ? isHi
                              ? "✓ मिलान"
                              : "✓ Match"
                            : t.result === false
                            ? isHi
                              ? "— नहीं"
                              : "— No"
                            : isHi
                            ? "? जाँचें"
                            : "? Check"}
                        </span>
                      </div>
                      <p className="mt-1 text-[12px] leading-snug text-[#5B665F]">
                        {humanTierReason(pack, t.matchedReason, t.result, isHi)}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {evaluation.nextQuestion && (
          <section className="animate-reveal rounded-[10px] border border-[#E8C77D] border-l-[5px] border-l-[#E8B95F] bg-[#FDF3DD] p-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <CircleHelp className="mt-0.5 h-5 w-5 shrink-0 text-[#6D4908]" />
                <div>
                  <p className="text-[12px] font-semibold text-[#6D4908]">
                    {isHi ? "आइए एक छोटी जानकारी जाँचें" : "Let’s check one quick detail"}
                  </p>
                  <p className="mt-1 text-[14.5px] font-medium text-[#29352E]">
                    {isHi
                      ? evaluation.nextQuestion.questionHinglish
                      : evaluation.nextQuestion.questionEnglish}
                  </p>
                </div>
              </div>

              {evaluation.nextQuestion.type === "boolean" ? (
                <div className="flex shrink-0 gap-2 pl-8 sm:pl-0">
                  <button
                    type="button"
                    onClick={() => onUpdateFact(evaluation.nextQuestion!.id, true)}
                    className="inline-flex h-9 items-center rounded-[7px] bg-[#214B3B] px-4 text-[13px] font-medium text-[#FFFFFF] transition hover:bg-[#18382C]"
                  >
                    {isHi ? "हाँ" : "Yes"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateFact(evaluation.nextQuestion!.id, false)}
                    className="h-9 rounded-[7px] border border-[#CFC8B8] bg-[#FFFFFF] px-4 text-[13px] font-medium text-[#29352E] transition hover:bg-[#F6F3EB]"
                  >
                    {isHi ? "नहीं" : "No"}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate("business")}
                  className="ml-8 inline-flex h-9 shrink-0 items-center gap-1 self-start rounded-[7px] bg-[#214B3B] px-3.5 text-[12.5px] font-medium text-[#FFFFFF] transition hover:bg-[#18382C] sm:ml-0 sm:self-auto"
                >
                  {isHi ? "उत्तर दें" : "Answer this"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </section>
        )}

        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="font-serif text-[21px] font-medium text-[#29352E]">
              {isHi
                ? `आपके अगले ${topThreeActions.length} कदम`
                : `Your next ${topThreeActions.length === 1 ? "step" : `${topThreeActions.length} steps`}`}
            </h2>
            <button
              type="button"
              onClick={() => onOpenExport("draft")}
              className="text-[12.5px] font-medium text-[#214B3B] underline decoration-[#AABBA8] underline-offset-4"
            >
              {isHi ? "प्रिंट योग्य ड्राफ्ट देखें" : "Preview printable draft"}
            </button>
          </div>

          {topThreeActions.length === 0 ? (
            <div className="rounded-[10px] border border-[#AABBA8] bg-[#DCE5D9]/60 p-5 text-[14px] text-[#214B3B]">
              {isHi ? (
                <>
                  ✓ समीक्षा के लिए सब तैयार दिख रहा है। आधिकारिक पोर्टल पर जाने से पहले अपना{" "}
                  <button
                    type="button"
                    onClick={() => onNavigate("application")}
                    className="font-semibold underline underline-offset-4"
                  >
                    आवेदन पूर्वावलोकन
                  </button>{" "}
                  देख लें।
                </>
              ) : (
                <>
                  ✓ Everything looks ready for review. Open your{" "}
                  <button
                    type="button"
                    onClick={() => onNavigate("application")}
                    className="font-semibold underline underline-offset-4"
                  >
                    application preview
                  </button>{" "}
                  before visiting the official portal.
                </>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {topThreeActions.map((act) => (
                <div
                  key={act.id}
                  className="flex flex-col justify-between gap-3 rounded-[9px] border border-[#E2DDD0] bg-[#FFFFFF] px-4 py-3.5 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold",
                        act.tone === "terracotta" && "bg-[#F9ECE5] text-[#843B21]",
                        act.tone === "mustard" && "bg-[#FDF3DD] text-[#6D4908]",
                        act.tone === "sage" && "bg-[#DCE5D9] text-[#214B3B]",
                        act.tone === "forest" && "bg-[#214B3B] text-[#FFFFFF]"
                      )}
                    >
                      {act.symbol}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-[#29352E]">{act.title}</p>
                      <p className="mt-0.5 text-[13px] text-[#5B665F]">{act.detail}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={act.onClick}
                    className="inline-flex h-9 shrink-0 items-center gap-1 self-start rounded-[7px] border border-[#CFC8B8] bg-[#F6F3EB] px-3 text-[12.5px] font-medium text-[#214B3B] transition hover:border-[#214B3B] hover:bg-[#DCE5D9]/60 sm:self-auto"
                  >
                    {act.cta}
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="border-t border-[#E2DDD0] pt-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-serif text-[18px] font-medium text-[#29352E]">
              {isHi
                ? "कोई जानकारी बदलनी है या सवाल पूछना है?"
                : "Want to update something or ask a question?"}
            </h2>
            <button
              type="button"
              onClick={onOpenHelpDesk}
              className="text-[12.5px] font-medium text-[#214B3B] underline decoration-[#AABBA8] underline-offset-4"
            >
              {isHi ? "सहायता डेस्क खोलें" : "Open Help Desk"}
            </button>
          </div>
          <form onSubmit={handleQuickSubmit} className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              id="overview-followup-input"
              name="followup"
              type="text"
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              placeholder={
                isHi
                  ? "उदाहरण: मेरा किचन किराए पर है और अभी NOC नहीं है…"
                  : "Example: My kitchen is rented and I don’t have the landlord letter yet…"
              }
              className="h-10 min-w-0 flex-1 rounded-[7px] border border-[#CFC8B8] bg-[#FFFFFF] px-3.5 text-[13.5px] text-[#29352E] placeholder:text-[#6E7872] focus:border-[#214B3B]"
            />
            <button
              type="submit"
              disabled={!quickText.trim()}
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-[7px] bg-[#214B3B] px-4 text-[13px] font-medium text-[#FFFFFF] transition hover:bg-[#18382C] disabled:opacity-40"
            >
              {isHi ? "सहायक से पूछें" : "Ask advisor"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
