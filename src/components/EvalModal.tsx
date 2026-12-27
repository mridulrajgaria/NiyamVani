"use client";

import { useEffect, useMemo } from "react";
import { Check, Info, X } from "lucide-react";
import { COST_ESTIMATE_NOTE } from "@/lib/config";
import { runGoldenEvaluation } from "@/lib/evalSuite";
import type { TelemetryStats } from "@/types/pack";
import { cn } from "@/lib/utils";

interface EvalModalProps {
  open: boolean;
  onClose: () => void;
  telemetry: TelemetryStats;
}

export function EvalModal({ open, onClose, telemetry }: EvalModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const report = useMemo(() => (open ? runGoldenEvaluation() : null), [open]);
  if (!open || !report) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#29352E]/35 p-2.5 backdrop-blur-[1px] sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Quality and reports"
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-[14px] border border-[#E8E4D9] bg-[#FFFEFA] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E8E4D9] bg-[#F6F3EB] px-4 py-3.5 sm:px-6 sm:py-4">
          <div>
            <h2 className="font-serif text-[20px] font-medium tracking-tight text-[#29352E]">
              Quality & Reports
            </h2>
            <p className="text-[12.5px] text-[#68746B]">
              Separated checks — no simulated baseline metrics are shown as measured results.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report"
            className="rounded-[8px] p-1.5 text-[#68746B] hover:bg-[#E8E4D9]/70 hover:text-[#29352E]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {/* Session metrics */}
          <div className="rounded-[12px] border border-[#E8E4D9] bg-[#F6F3EB]/60 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#68746B]">
              Current Session Activity
            </p>
            <div className="mt-3 grid grid-cols-2 gap-3 text-[12px] sm:grid-cols-4 lg:grid-cols-7">
              <div>
                <p className="text-[11px] text-[#68746B]">Messages</p>
                <p className="font-semibold tabular-nums text-[16px] text-[#29352E]">
                  {telemetry.totalTurns}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#68746B]">Doc scans</p>
                <p className="font-semibold tabular-nums text-[16px] text-[#29352E]">
                  {telemetry.docCalls}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#68746B]">Live assistant</p>
                <p className="font-semibold tabular-nums text-[16px] text-[#214B3B]">
                  {telemetry.geminiCalls}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#68746B]">Offline / Sample</p>
                <p className="font-semibold tabular-nums text-[16px] text-[#A66B24]">
                  {telemetry.localFallbackCalls} / {telemetry.scriptedTurns}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#68746B]">Avg AI time</p>
                <p className="font-semibold tabular-nums text-[16px] text-[#29352E]">
                  {telemetry.avgAiLatencyMs} ms
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#68746B]">Avg check time</p>
                <p className="font-semibold tabular-nums text-[16px] text-[#28734D]">
                  {telemetry.avgRuleLatencyMs} ms
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#68746B]">Est. API cost</p>
                <p className="font-semibold tabular-nums text-[16px] text-[#29352E]">
                  ₹{telemetry.totalCostInr.toFixed(4)}
                </p>
              </div>
            </div>
            <p className="mt-2.5 flex items-start gap-1.5 text-[11px] text-[#68746B]">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {COST_ESTIMATE_NOTE}
            </p>
          </div>

          <div className="space-y-4">
            {report.suites.map((suite) => (
              <div
                key={suite.id}
                className="overflow-hidden rounded-[12px] border border-[#E8E4D9] bg-[#FFFEFA]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E4D9] bg-[#F6F3EB]/60 px-4 py-3">
                  <div>
                    <h3 className="text-[13.5px] font-semibold text-[#29352E]">
                      {suite.title}
                    </h3>
                    <p className="text-[12px] text-[#68746B]">{suite.statusNote}</p>
                  </div>
                  {suite.status === "executed" ? (
                    <div className="flex items-center gap-3 text-[11.5px] tabular-nums">
                      <span className="rounded-md bg-[#28734D]/12 px-2 py-0.5 font-semibold text-[#28734D]">
                        {suite.passed}/{suite.total} passed ({suite.accuracyPct}%)
                      </span>
                      <span className="text-[#68746B]">{suite.avgLatencyMs} ms avg</span>
                      <span className="text-[#68746B]">₹{suite.estimatedCostInr}</span>
                    </div>
                  ) : (
                    <span className="rounded-md border border-[#A66B24]/30 bg-[#A66B24]/10 px-2 py-0.5 text-[10.5px] font-semibold uppercase text-[#A66B24]">
                      Unavailable
                    </span>
                  )}
                </div>

                {suite.cases.length > 0 && (
                  <div className="divide-y divide-[#E8E4D9]/70">
                    {suite.cases.map((c) => (
                      <div
                        key={c.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-[12px]"
                      >
                        <div className="min-w-[200px] flex-1">
                          <span className="mr-2 font-mono text-[10.5px] text-[#68746B]">
                            {c.id}
                          </span>
                          <span className="text-[#29352E]">{c.title}</span>
                          {c.failureReason && (
                            <p className="text-[11px] text-[#B54D44]">{c.failureReason}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-3 font-mono text-[10.5px]">
                          <span className="text-[#68746B]">{c.latencyMs}ms</span>
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 font-semibold",
                              c.passed ? "text-[#28734D]" : "text-[#B54D44]"
                            )}
                          >
                            {c.passed && <Check className="h-3 w-3" />}
                            {c.passed ? "PASS" : "FAIL"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="border-t border-[#E8E4D9] pt-4">
            <h3 className="text-[12.5px] font-semibold text-[#29352E]">
              Limitations & Honest Disclosures
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[12px] text-[#68746B]">
              {report.knownLimitations.map((lim, i) => (
                <li key={i}>{lim}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
