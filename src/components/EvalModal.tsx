"use client";

import { useMemo } from "react";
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
  const report = useMemo(() => (open ? runGoldenEvaluation() : null), [open]);
  if (!open || !report) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/30 p-4 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Accuracy and reports"
    >
      <div
        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E3E7E6] bg-[#F6F7F4] px-6 py-4">
          <div>
            <h2 className="font-serif text-[18px] font-semibold tracking-tight text-[#11181C]">
              Accuracy & Reports
            </h2>
            <p className="text-[12px] text-[#64748B]">
              Separated evaluation suites — no simulated baseline metrics are presented as real results.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report"
            className="rounded-md p-1.5 text-[#94A3B8] hover:bg-white hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {/* Live Session Telemetry (AI vs Rule latency split clearly!) */}
          <div className="rounded-xl border border-[#E3E7E6] bg-[#FAFBFB] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#687378]">
              Current Session Telemetry
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-3 text-[12px] sm:grid-cols-4 lg:grid-cols-7">
              <div>
                <p className="text-[10.5px] text-[#687378]">Chat/Voice turns</p>
                <p className="font-mono text-[15px] font-semibold tabular-nums text-[#11181C]">
                  {telemetry.totalTurns}
                </p>
              </div>
              <div>
                <p className="text-[10.5px] text-[#687378]">Doc scans</p>
                <p className="font-mono text-[15px] font-semibold tabular-nums text-[#11181C]">
                  {telemetry.docCalls}
                </p>
              </div>
              <div>
                <p className="text-[10.5px] text-[#687378]">Live Gemini</p>
                <p className="font-mono text-[15px] font-semibold tabular-nums text-[#0F3D3E]">
                  {telemetry.geminiCalls}
                </p>
              </div>
              <div>
                <p className="text-[10.5px] text-[#687378]">Fallbacks / Scripted</p>
                <p className="font-mono text-[15px] font-semibold tabular-nums text-[#92400E]">
                  {telemetry.localFallbackCalls} / {telemetry.scriptedTurns}
                </p>
              </div>
              <div>
                <p className="text-[10.5px] text-[#687378]">Avg AI Latency</p>
                <p className="font-mono text-[15px] font-semibold tabular-nums text-[#11181C]">
                  {telemetry.avgAiLatencyMs} ms
                </p>
              </div>
              <div>
                <p className="text-[10.5px] text-[#687378]">Avg Rule Latency</p>
                <p className="font-mono text-[15px] font-semibold tabular-nums text-[#0F766E]">
                  {telemetry.avgRuleLatencyMs} ms
                </p>
              </div>
              <div>
                <p className="text-[10.5px] text-[#687378]">Est. API Cost</p>
                <p className="font-mono text-[15px] font-semibold tabular-nums text-[#11181C]">
                  ₹{telemetry.totalCostInr.toFixed(4)}
                </p>
              </div>
            </div>
            <p className="mt-2 flex items-start gap-1.5 text-[10.5px] text-[#687378]">
              <Info className="mt-0.5 h-3 w-3 shrink-0" />
              {COST_ESTIMATE_NOTE}
            </p>
          </div>

          {/* 5 Separated Suites */}
          <div className="space-y-4">
            {report.suites.map((suite) => (
              <div key={suite.id} className="overflow-hidden rounded-xl border border-[#E3E7E6] bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3E7E6] bg-[#F8FAF9] px-4 py-3">
                  <div>
                    <h3 className="text-[13px] font-semibold text-[#11181C]">{suite.title}</h3>
                    <p className="text-[11.5px] text-[#64748B]">{suite.statusNote}</p>
                  </div>
                  {suite.status === "executed" ? (
                    <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums">
                      <span className="rounded bg-[#ECFDF5] px-2 py-0.5 font-semibold text-[#065F46]">
                        {suite.passed}/{suite.total} passed ({suite.accuracyPct}%)
                      </span>
                      <span className="text-[#64748B]">{suite.avgLatencyMs} ms avg</span>
                      <span className="text-[#64748B]">₹{suite.estimatedCostInr}</span>
                    </div>
                  ) : (
                    <span className="rounded border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 font-mono text-[10.5px] font-semibold uppercase text-[#92400E]">
                      Unavailable
                    </span>
                  )}
                </div>

                {suite.cases.length > 0 && (
                  <div className="divide-y divide-[#F1F4F3]">
                    {suite.cases.map((c) => (
                      <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-[12px]">
                        <div className="min-w-[200px] flex-1">
                          <span className="mr-2 font-mono text-[10.5px] text-[#687378]">{c.id}</span>
                          <span className="text-[#11181C]">{c.title}</span>
                          {c.failureReason && (
                            <p className="text-[11px] text-[#991B1B]">{c.failureReason}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-3 font-mono text-[10.5px]">
                          <span className="text-[#687378]">{c.latencyMs}ms</span>
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 font-semibold",
                              c.passed ? "text-[#0F766E]" : "text-[#991B1B]"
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

          <div className="border-t border-[#E3E7E6] pt-4">
            <h3 className="text-[12px] font-semibold text-[#11181C]">Limitations & Honest Disclosures</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[12px] text-[#475569]">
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
