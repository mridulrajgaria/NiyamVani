"use client";

import { ArrowRight, BookOpen } from "lucide-react";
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
  facts: Record<string, FactEntry>;
  evaluation: PathwayEvaluation;
  lastDiff: PathwayDiff | null;
  onOpenSource: (sourceId: string) => void;
  onNavigate: (section: NavSection) => void;
  onOpenExport: (tab: "pack" | "draft" | "escalation") => void;
}

const RAIL_HEADER_TINT = {
  emerald: "bg-[#F2FAF7]",
  amber: "bg-[#FDFBF2]",
  indigo: "bg-[#F4F6FC]",
  rose: "bg-[#FDF4F4]",
  slate: "bg-[#F6F8F8]",
};

const CONFIDENCE_LABEL = {
  confirmed: "Clear match",
  provisional: "Likely match",
  needs_info: "Need more details",
  escalated: "Officer check needed",
};

export function CaseSummaryRail({
  pack,
  facts,
  evaluation,
  lastDiff,
  onOpenSource,
  onNavigate,
  onOpenExport,
}: CaseSummaryRailProps) {
  const pw = evaluation.determinedPathway;
  const triggeredEsc = evaluation.escalations.filter((e) => e.triggered);
  const keyFactIds = [
    "annual_turnover_inr",
    "kind_of_business",
    "state_name",
    "premises_ownership",
    "interstate_ecommerce",
  ].filter((id) => pack.factFields.some((f) => f.id === id));

  const headerTint =
    evaluation.pathwayConfidence === "escalated"
      ? RAIL_HEADER_TINT.rose
      : pw
      ? RAIL_HEADER_TINT[pw.accent]
      : RAIL_HEADER_TINT.slate;

  return (
    <aside className="no-print hidden w-[312px] shrink-0 flex-col overflow-y-auto border-l border-[#E1E6E4] bg-[#FAFBFB] xl:flex">
      {/* Recommended License Block */}
      <div className={cn("border-b border-[#E6EAE8] p-5", headerTint)}>
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-medium uppercase tracking-wider text-[#6E7C80]">
            Recommended License
          </span>
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#3F4E50]">
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                evaluation.pathwayConfidence === "confirmed"
                  ? "bg-[#0F766E]"
                  : evaluation.pathwayConfidence === "escalated"
                  ? "bg-[#B91C1C]"
                  : evaluation.pathwayConfidence === "provisional"
                  ? "bg-[#B45309]"
                  : "bg-[#94A3B8]"
              )}
            />
            {CONFIDENCE_LABEL[evaluation.pathwayConfidence]}
          </span>
        </div>

        <h2 className="mt-2 font-serif text-[19px] font-semibold leading-snug tracking-tight text-[#11181C]">
          {pw ? pw.label : "Not decided yet"}
        </h2>
        <p className="mt-0.5 text-[12px] text-[#526063]">
          {pw ? pw.formName : "Share your basic business details to check"}
        </p>

        {/* Readiness Progress */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#526063]">How ready you are</span>
            <span className="font-mono font-semibold tabular-nums text-[#0F3D3E]">
              {evaluation.readinessScore}%
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-black/8">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-300",
                evaluation.readinessScore >= 80
                  ? "bg-[#0F766E]"
                  : evaluation.readinessScore >= 50
                  ? "bg-[#0F3D3E]"
                  : "bg-[#B45309]"
              )}
              style={{ width: `${evaluation.readinessScore}%` }}
            />
          </div>
        </div>

        {pw && (
          <dl className="mt-4 space-y-2 border-t border-black/8 pt-3 text-[11.5px]">
            <div className="flex justify-between gap-2">
              <dt className="text-[#687378]">Issued by</dt>
              <dd className="text-right font-medium text-[#11181C]">
                {pw.authority.replace(" (CLA), FSSAI", "").replace(" (SLA) / State FDA", "")}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#687378]">Typical fee</dt>
              <dd className="text-right font-medium text-[#11181C]">
                {pw.feeGuide.split("(")[0].trim()}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#687378]">Validity</dt>
              <dd className="max-w-[160px] text-right font-medium text-[#11181C]">
                {pw.validity.split("(")[0].trim()}
              </dd>
            </div>
          </dl>
        )}
      </div>

      {/* Subtle Change Notice — only when the recommended licence actually changes */}
      {lastDiff && lastDiff.fromPathwayId !== lastDiff.toPathwayId && (
        <div className="border-b border-[#EFE7CE] bg-[#FFFDF5] px-5 py-3.5">
          <div className="border-l-2 border-[#B45309] pl-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9A5B06]">
              License Type Changed
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-[12px] font-semibold text-[#11181C]">
              <span>{lastDiff.fromPathwayLabel}</span>
              <ArrowRight className="h-3 w-3 text-[#B45309]" />
              <span>{lastDiff.toPathwayLabel}</span>
            </p>
            <p className="mt-0.5 text-[11px] text-[#687378]">
              Updated from your latest details
              {lastDiff.newlyRequiredDocs.length > 0 &&
                ` · +${lastDiff.newlyRequiredDocs.length} doc(s)`}
            </p>
          </div>
        </div>
      )}

      {/* Low confidence alert */}
      {evaluation.lowConfidenceFacts.length > 0 && (
        <div className="border-b border-[#F5C2C2] bg-[#FEF2F2] px-5 py-3 text-[11.5px] text-[#991B1B]">
          <p className="font-semibold">
            {evaluation.lowConfidenceFacts.length} detail(s) need confirmation
          </p>
          <button
            type="button"
            onClick={() => onNavigate("audit")}
            className="mt-0.5 font-medium underline"
          >
            Review in Business Details
          </button>
        </div>
      )}

      {/* Checklist Overview */}
      <div className="border-b border-[#EAEEEC] p-5">
        <p className="text-[10px] font-medium uppercase tracking-wider text-[#7A8589]">
          Rules Overview
        </p>
        <div className="mt-2.5 divide-y divide-[#EFF2F1] text-[12px]">
          {[
            { label: "Required", value: evaluation.counts.applicable, dot: "bg-[#0F766E]", chip: "bg-[#ECFDF5] text-[#065F46]" },
            { label: "Depends on case", value: evaluation.counts.conditional, dot: "bg-[#B45309]", chip: "bg-[#FFFBEB] text-[#92400E]" },
            { label: "Needs check", value: evaluation.counts.unresolved, dot: "bg-[#B91C1C]", chip: "bg-[#FEF2F2] text-[#991B1B]" },
            { label: "Not needed", value: evaluation.counts.inapplicable, dot: "bg-[#CBD3D1]", chip: "bg-[#F4F5F6] text-[#52525B]" },
          ].map((row) => (
            <button
              key={row.label}
              type="button"
              onClick={() => onNavigate("matrix")}
              className="flex w-full items-center justify-between py-2 text-left transition hover:text-[#0F3D3E]"
            >
              <span className="flex items-center gap-2 text-[#4B585B]">
                <span className={cn("h-1.5 w-1.5 rounded-full", row.dot)} />
                {row.label}
              </span>
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums",
                  row.value > 0 ? row.chip : "text-[#94A3B8]"
                )}
              >
                {row.value}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Key Facts Snapshot */}
      <div className="border-b border-[#EAEEEC] p-5">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-medium uppercase tracking-wider text-[#7A8589]">
            Your Business
          </p>
          <button
            type="button"
            onClick={() => onNavigate("audit")}
            className="text-[11px] font-medium text-[#0F3D3E] hover:underline"
          >
            Edit
          </button>
        </div>
        <dl className="mt-2.5 space-y-2 text-[12px]">
          {keyFactIds.map((id) => {
            const def = pack.factFields.find((f) => f.id === id);
            const entry = facts[id];
            return (
              <div key={id} className="flex items-center justify-between gap-2">
                <dt className="truncate text-[#687378]">{def?.label.replace("Expected ", "")}</dt>
                <dd
                  className={cn(
                    "shrink-0 font-mono text-[11px]",
                    entry?.ambiguous
                      ? "font-semibold text-[#B91C1C]"
                      : entry
                      ? "font-medium text-[#11181C]"
                      : "text-[#C4CCCC]"
                  )}
                >
                  {entry ? formatFactValue(entry.value, def?.unit) : "—"}
                </dd>
              </div>
            );
          })}
        </dl>
      </div>

      {/* Footer Actions */}
      <div className="mt-auto space-y-2 p-5">
        {triggeredEsc.length > 0 && (
          <button
            type="button"
            onClick={() => onNavigate("escalations")}
            className="w-full rounded-md border border-[#F5C2C2] bg-[#FEF2F2] px-3 py-2 text-[12px] font-medium text-[#991B1B] transition hover:bg-[#FDE8E8]"
          >
            See {triggeredEsc.length} Item{triggeredEsc.length > 1 ? "s" : ""} Needing Official Help
          </button>
        )}
        <button
          type="button"
          onClick={() => onOpenExport("draft")}
          className="w-full rounded-md border border-[#D4DCD9] bg-white px-3 py-2 text-[12px] font-medium text-[#0F3D3E] transition hover:bg-[#EAF4F2]"
        >
          Preview Practice Form
        </button>

        {pw && pw.sourceIds[0] && (
          <button
            type="button"
            onClick={() => onOpenSource(pw.sourceIds[0])}
            className="flex w-full items-center justify-center gap-1.5 pt-1 text-[11px] text-[#687378] hover:text-[#0F3D3E]"
          >
            <BookOpen className="h-3 w-3" />
            Read the official rule
          </button>
        )}
      </div>
    </aside>
  );
}
