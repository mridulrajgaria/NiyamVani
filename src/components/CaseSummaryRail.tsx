"use client";

import { useEffect } from "react";
import { ArrowRight, BookOpen, X } from "lucide-react";
import type {
  FactEntry,
  JourneyPack,
  PathwayDiff,
  PathwayEvaluation,
} from "@/types/pack";
import type { NavSection } from "./AppSidebar";
import { cn, formatFactValue } from "@/lib/utils";

interface CaseSummaryRailProps {
  pack: JourneyPack;
  lang: "hinglish" | "english";
  facts: Record<string, FactEntry>;
  evaluation: PathwayEvaluation;
  lastDiff: PathwayDiff | null;
  onOpenSource: (sourceId: string) => void;
  onNavigate: (section: NavSection) => void;
  onOpenExport: (tab: "pack" | "draft" | "escalation") => void;
  drawerOpen: boolean;
  onCloseDrawer: () => void;
}

const CONFIDENCE_LABEL_EN = {
  confirmed: "Clear match",
  provisional: "Likely match",
  needs_info: "More details needed",
  escalated: "Official check needed",
};

const CONFIDENCE_LABEL_HI = {
  confirmed: "स्पष्ट मिलान",
  provisional: "संभावित मिलान",
  needs_info: "और जानकारी चाहिए",
  escalated: "अधिकारी से पुष्टि आवश्यक",
};

const FRIENDLY_FACT_LABELS_EN: Record<string, string> = {
  annual_turnover_inr: "Yearly Sales",
  kind_of_business: "Business Type",
  state_name: "State",
  premises_ownership: "Premises",
  interstate_ecommerce: "Online Sales",
};

const FRIENDLY_FACT_LABELS_HI: Record<string, string> = {
  annual_turnover_inr: "सालाना बिक्री",
  kind_of_business: "व्यवसाय का प्रकार",
  state_name: "राज्य",
  premises_ownership: "जगह",
  interstate_ecommerce: "ऑनलाइन बिक्री",
};

function formatHumanFactValue(
  pack: JourneyPack,
  fieldId: string,
  entry: FactEntry | undefined,
  isHi: boolean
): string {
  if (!entry) return isHi ? "नहीं बताया" : "Not shared";
  const def = pack.factFields.find((f) => f.id === fieldId);
  if (def?.type === "enum" && def.options && typeof entry.value === "string") {
    const opt = def.options.find((o) => o.value === entry.value);
    if (opt) {
      return (isHi ? opt.hinglishLabel : opt.label).split("/")[0].trim();
    }
  }
  if (typeof entry.value === "boolean" && isHi) {
    return entry.value ? "हाँ" : "नहीं";
  }
  return formatFactValue(entry.value, def?.unit);
}

export function CaseSummaryRail({
  pack,
  lang,
  facts,
  evaluation,
  lastDiff,
  onOpenSource,
  onNavigate,
  onOpenExport,
  drawerOpen,
  onCloseDrawer,
}: CaseSummaryRailProps) {
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseDrawer();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen, onCloseDrawer]);

  if (!drawerOpen) return null;

  const isHi = lang !== "english";
  const pw = evaluation.determinedPathway;
  const triggeredEsc = evaluation.escalations.filter((e) => e.triggered);
  const keyFactIds = [
    "annual_turnover_inr",
    "kind_of_business",
    "state_name",
    "premises_ownership",
    "interstate_ecommerce",
  ].filter((id) => pack.factFields.some((f) => f.id === id));

  const go = (sec: NavSection) => {
    onNavigate(sec);
    onCloseDrawer();
  };
  const openExp = (tab: "pack" | "draft" | "escalation") => {
    onOpenExport(tab);
    onCloseDrawer();
  };
  const openSrc = (id: string) => {
    onOpenSource(id);
    onCloseDrawer();
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={isHi ? "लाइसेंस सारांश" : "Licence summary"}
    >
      <div className="fixed inset-0 bg-[#29352E]/25" onClick={onCloseDrawer} />

      <aside className="relative z-10 flex h-full w-[min(340px,92vw)] flex-col overflow-y-auto border-l border-[#E2DDD0] bg-[#F6F3EB]">
        <div className="flex h-[58px] shrink-0 items-center justify-between border-b border-[#E4DFD3] bg-[#F6F3EB] px-5">
          <p className="font-serif text-[17px] font-medium text-[#29352E]">
            {isHi ? "केस सारांश" : "Case Summary"}
          </p>
          <button
            type="button"
            onClick={onCloseDrawer}
            aria-label={isHi ? "सारांश बंद करें" : "Close case summary"}
            className="flex h-8 w-8 items-center justify-center rounded-[6px] text-[#5C6860] transition hover:bg-[#E4DFD3]/70 hover:text-[#29352E]"
          >
            <X strokeWidth={1.7} className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-[#E4DFD3] px-5 py-5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="uppercase tracking-[0.06em] text-[#76817A]">
              {isHi ? "अनुशंसित लाइसेंस" : "Recommended Licence"}
            </span>
            <span className="flex shrink-0 items-center gap-1.5 whitespace-nowrap font-medium text-[#29352E]">
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  evaluation.pathwayConfidence === "confirmed"
                    ? "bg-[#28734D]"
                    : evaluation.pathwayConfidence === "escalated"
                    ? "bg-[#B54D44]"
                    : evaluation.pathwayConfidence === "provisional"
                    ? "bg-[#A66B24]"
                    : "bg-[#AABBA8]"
                )}
              />
              {isHi
                ? CONFIDENCE_LABEL_HI[evaluation.pathwayConfidence]
                : CONFIDENCE_LABEL_EN[evaluation.pathwayConfidence]}
            </span>
          </div>

          <h2 className="mt-2 font-serif text-[22px] font-medium leading-snug tracking-tight text-[#29352E]">
            {pw ? pw.label : isHi ? "कुछ विवरण बाकी हैं" : "Just a few details left"}
          </h2>
          <p className="mt-1 text-[12.5px] text-[#5C6860]">
            {pw
              ? pw.formName
              : isHi
              ? "अपने फ़ूड बिज़नेस के बारे में कुछ बुनियादी जानकारी साझा करें।"
              : "Share a few basics about your food business."}
          </p>

          <div className="mt-5">
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-[#5C6860]">{isHi ? "तैयारी" : "Readiness"}</span>
              <span className="font-medium tabular-nums text-[#214B3B]">
                {evaluation.readinessScore}%
              </span>
            </div>
            <div className="mt-2 h-[3px] w-full overflow-hidden bg-[#E4DFD3]">
              <div
                className={cn(
                  "h-full transition-all duration-300",
                  evaluation.readinessScore >= 80
                    ? "bg-[#28734D]"
                    : evaluation.readinessScore >= 50
                    ? "bg-[#214B3B]"
                    : "bg-[#C87958]"
                )}
                style={{ width: `${evaluation.readinessScore}%` }}
              />
            </div>
          </div>

          {pw && (
            <dl className="mt-4 space-y-2 border-t border-[#E4DFD3] pt-3.5 text-[12px]">
              <div className="flex justify-between gap-2">
                <dt className="text-[#76817A]">{isHi ? "प्राधिकरण" : "Authority"}</dt>
                <dd className="text-right font-medium text-[#29352E]">
                  {pw.authority
                    .replace(" (CLA), FSSAI", "")
                    .replace(" (SLA) / State FDA", "")}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#76817A]">{isHi ? "सामान्य शुल्क" : "Typical fee"}</dt>
                <dd className="text-right font-medium tabular-nums text-[#29352E]">
                  {pw.feeGuide.split("(")[0].trim()}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#76817A]">{isHi ? "वैधता" : "Validity"}</dt>
                <dd className="max-w-[175px] text-right font-medium text-[#29352E]">
                  {pw.validity.split("(")[0].trim()}
                </dd>
              </div>
            </dl>
          )}
        </div>

        {lastDiff && lastDiff.fromPathwayId !== lastDiff.toPathwayId && (
          <div className="border-b border-[#E4DFD3] bg-[#F6F3EB] px-5 py-3.5">
            <div className="border-l-2 border-[#C87958] pl-3">
              <p className="text-[10.5px] font-medium uppercase tracking-[0.06em] text-[#A66B24]">
                {isHi ? "लाइसेंस अपडेट हुआ" : "Licence Updated"}
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[12.5px] font-medium text-[#29352E]">
                <span>{lastDiff.fromPathwayLabel}</span>
                <ArrowRight className="h-3 w-3 text-[#C87958]" />
                <span>{lastDiff.toPathwayLabel}</span>
              </p>
              <p className="mt-0.5 text-[11.5px] text-[#5C6860]">
                {isHi ? "आपके ताज़ा उत्तरों के आधार पर" : "Based on your latest answers"}
                {lastDiff.newlyRequiredDocs.length > 0 &&
                  (isHi
                    ? ` · +${lastDiff.newlyRequiredDocs.length} नए कागज़`
                    : ` · +${lastDiff.newlyRequiredDocs.length} doc${
                        lastDiff.newlyRequiredDocs.length > 1 ? "s" : ""
                      }`)}
              </p>
            </div>
          </div>
        )}

        {evaluation.lowConfidenceFacts.length > 0 && (
          <div className="border-b border-[#E4DFD3] bg-[#B54D44]/[0.05] px-5 py-3 text-[12px] text-[#B54D44]">
            <p className="font-medium">
              {isHi
                ? `${evaluation.lowConfidenceFacts.length} जानकारी की पुष्टि आवश्यक है`
                : `${evaluation.lowConfidenceFacts.length} detail${
                    evaluation.lowConfidenceFacts.length > 1 ? "s" : ""
                  } need confirmation`}
            </p>
            <button
              type="button"
              onClick={() => go("business")}
              className="mt-0.5 underline underline-offset-2"
            >
              {isHi ? "व्यवसाय विवरण में देखें" : "Review in Business Details"}
            </button>
          </div>
        )}

        <div className="border-b border-[#E4DFD3] px-5 py-4">
          <p className="text-[11px] uppercase tracking-[0.06em] text-[#76817A]">
            {isHi ? "आवश्यकताओं का सारांश" : "Requirements Overview"}
          </p>
          <div className="mt-2 divide-y divide-[#E4DFD3]/70 text-[12.5px]">
            {[
              { label: isHi ? "आवश्यक" : "Required", value: evaluation.counts.applicable, dot: "bg-[#28734D]" },
              { label: isHi ? "स्थिति पर निर्भर" : "Depends on case", value: evaluation.counts.conditional, dot: "bg-[#A66B24]" },
              { label: isHi ? "जाँच आवश्यक" : "Needs check", value: evaluation.counts.unresolved, dot: "bg-[#B54D44]" },
              { label: isHi ? "आवश्यक नहीं" : "Not needed", value: evaluation.counts.inapplicable, dot: "bg-[#AABBA8]" },
            ].map((row) => (
              <button
                key={row.label}
                type="button"
                onClick={() => go("requirements")}
                className="flex min-h-[36px] w-full items-center justify-between py-1.5 text-left transition hover:text-[#214B3B]"
              >
                <span className="flex items-center gap-2 text-[#29352E]">
                  <span className={cn("h-1.5 w-1.5 rounded-full", row.dot)} />
                  {row.label}
                </span>
                <span className="font-medium tabular-nums text-[#5C6860]">{row.value}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="border-b border-[#E4DFD3] px-5 py-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] uppercase tracking-[0.06em] text-[#76817A]">
              {isHi ? "आपका व्यवसाय" : "Your Business"}
            </p>
            <button
              type="button"
              onClick={() => go("business")}
              className="text-[12px] font-medium text-[#214B3B] hover:underline"
            >
              {isHi ? "बदलें" : "Edit"}
            </button>
          </div>
          <dl className="mt-2.5 divide-y divide-[#E4DFD3]/60 text-[12px]">
            {keyFactIds.map((id) => {
              const def = pack.factFields.find((f) => f.id === id);
              const entry = facts[id];
              const label = isHi
                ? FRIENDLY_FACT_LABELS_HI[id] ?? def?.hinglishLabel ?? id
                : FRIENDLY_FACT_LABELS_EN[id] ?? def?.label.replace("Expected ", "") ?? id;
              return (
                <div key={id} className="flex items-baseline justify-between gap-3 py-2">
                  <dt className="shrink-0 text-[#76817A]">{label}</dt>
                  <dd
                    className={cn(
                      "truncate text-right tabular-nums",
                      entry?.ambiguous
                        ? "font-medium text-[#B54D44]"
                        : entry
                        ? "font-medium text-[#29352E]"
                        : "text-[#76817A]"
                    )}
                  >
                    {formatHumanFactValue(pack, id, entry, isHi)}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>

        <div className="mt-auto space-y-2 px-5 py-4">
          {triggeredEsc.length > 0 && (
            <button
              type="button"
              onClick={() => go("help")}
              className="min-h-[38px] w-full rounded-[6px] border border-[#B54D44]/35 bg-[#B54D44]/[0.05] px-3 py-2 text-[12.5px] font-medium text-[#B54D44] transition hover:bg-[#B54D44]/10"
            >
              {isHi
                ? `${triggeredEsc.length} आधिकारिक सवाल देखें`
                : `Review ${triggeredEsc.length} Official Question${triggeredEsc.length > 1 ? "s" : ""}`}
            </button>
          )}

          <button
            type="button"
            onClick={() => openExp("draft")}
            className="min-h-[38px] w-full rounded-[6px] border border-[#CFC9BA] bg-[#FFFEFA] px-3 py-2 text-[12.5px] font-medium text-[#29352E] transition hover:bg-[#F6F3EB]"
          >
            {isHi ? "निर्णय पैक डाउनलोड करें" : "Export Decision Pack"}
          </button>

          {pw?.sourceIds[0] && (
            <button
              type="button"
              onClick={() => openSrc(pw.sourceIds[0])}
              className="flex min-h-[34px] w-full items-center justify-center gap-1.5 pt-1 text-[12px] text-[#5C6860] transition hover:text-[#214B3B]"
            >
              <BookOpen strokeWidth={1.6} className="h-3.5 w-3.5" />
              {isHi ? "आधिकारिक नियम देखें" : "View official provision"}
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
