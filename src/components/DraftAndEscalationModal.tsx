"use client";

import { useEffect, useState } from "react";
import { Download, Printer, X } from "lucide-react";
import { buildDecisionPackExport } from "@/engine/ruleEngine";
import type {
  AuditEvent,
  FactConflict,
  FactEntry,
  JourneyPack,
  PathwayEvaluation,
  UploadedDocRecord,
} from "@/types/pack";
import { cn, formatFactValue } from "@/lib/utils";

interface DraftAndEscalationModalProps {
  open: boolean;
  lang?: "hinglish" | "english";
  initialTab?: "pack" | "draft" | "escalation";
  onClose: () => void;
  pack: JourneyPack;
  facts: Record<string, FactEntry>;
  evaluation: PathwayEvaluation;
  uploadedDocs: UploadedDocRecord[];
  conflicts: FactConflict[];
  auditLog: AuditEvent[];
}

export function DraftAndEscalationModal({
  open,
  lang = "english",
  initialTab = "pack",
  onClose,
  pack,
  facts,
  evaluation,
  uploadedDocs,
  conflicts,
  auditLog,
}: DraftAndEscalationModalProps) {
  const [tab, setTab] = useState<"pack" | "draft" | "escalation">(initialTab);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const triggeredEscalations = evaluation.escalations.filter((e) => e.triggered);
  const exportObj = buildDecisionPackExport(
    pack,
    facts,
    evaluation,
    uploadedDocs,
    auditLog,
    conflicts
  );

  const downloadJson = () => {
    const blob = new Blob([JSON.stringify(exportObj, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `niyamvani-decision-pack-${pack.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#29352E]/35 p-2.5 backdrop-blur-[1px] sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Download your summary"
    >
      <div
        className="print-container flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-[14px] border border-[#E8E4D9] bg-[#FFFEFA] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E4D9] bg-[#F6F3EB] px-4 py-3.5 sm:px-6 sm:py-4">
          <div>
            <h2 className="font-serif text-[20px] font-medium tracking-tight text-[#29352E]">
              {lang !== "english" ? "अपना सारांश डाउनलोड करें" : "Download Your Summary"}
            </h2>
            <p className="text-[12.5px] text-[#68746B]">
              {pack.title} · {lang !== "english" ? "केवल तैयारी के लिए प्रति" : "Preparation copy only"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={downloadJson}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#E8E4D9] bg-[#FFFEFA] px-3 text-[12px] font-medium text-[#29352E] hover:bg-[#DCE5D9]/50"
            >
              <Download className="h-3.5 w-3.5" />
              JSON
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-[#214B3B] px-3 text-[12px] font-medium text-[#FFFEFA] hover:bg-[#193D31]"
            >
              <Printer className="h-3.5 w-3.5" />
              {lang !== "english" ? "प्रिंट / PDF" : "Print / PDF"}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close summary dialog"
              className="rounded-[8px] p-1.5 text-[#68746B] hover:bg-[#E8E4D9]/70 hover:text-[#29352E]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="no-print flex overflow-x-auto border-b border-[#E8E4D9] bg-[#FFFEFA] px-3 sm:px-6">
          {[
            { id: "pack", label: lang !== "english" ? "सारांश" : "Overview" },
            { id: "draft", label: lang !== "english" ? "अभ्यास फ़ॉर्म" : "Practice Form" },
            {
              id: "escalation",
              label:
                lang !== "english"
                  ? `अधिकारी सहायता (${triggeredEscalations.length})`
                  : `Official Help (${triggeredEscalations.length})`,
            },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={cn(
                "border-b-2 px-4 py-2.5 text-[12.5px] font-medium transition",
                tab === t.id
                  ? "border-[#214B3B] text-[#214B3B]"
                  : "border-transparent text-[#68746B] hover:text-[#29352E]"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="border-b border-[#E8E4D9] bg-[#A66B24]/[0.08] px-6 py-2 text-[11.5px] font-medium text-[#7D4F18]">
          {lang !== "english"
            ? "केवल अभ्यास प्रति — यह सरकार को नहीं भेजी गई है और यह आधिकारिक अनुमोदन नहीं है।"
            : "Practice copy only — this is not submitted to the government and is not an official approval."}
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {tab === "pack" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E8E4D9] pb-4">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#68746B]">
                    {lang !== "english" ? "अनुशंसित लाइसेंस" : "Recommended Licence"}
                  </p>
                  <h3 className="mt-1 font-serif text-[22px] font-medium text-[#29352E]">
                    {evaluation.determinedPathway?.label ?? "More details needed"}
                  </h3>
                  <p className="text-[12.5px] text-[#68746B]">
                    {evaluation.determinedPathway?.formName ?? "Pending details"} ·{" "}
                    {evaluation.determinedPathway?.authority ?? pack.authority}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-[#68746B]">
                    {lang !== "english" ? "तैयारी" : "Readiness"}
                  </p>
                  <p className="font-serif text-[28px] font-semibold tabular-nums text-[#214B3B]">
                    {evaluation.readinessScore}%
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto rounded-[12px] border border-[#E8E4D9]">
                <table className="w-full min-w-[520px] text-left text-[12.5px]">
                  <thead className="bg-[#F6F3EB] text-[10.5px] uppercase tracking-wider text-[#68746B]">
                    <tr>
                      <th className="px-3.5 py-2.5">Code</th>
                      <th className="px-3.5 py-2.5">Requirement</th>
                      <th className="px-3.5 py-2.5">Status</th>
                      <th className="px-3.5 py-2.5">Source</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8E4D9]/70">
                    {evaluation.requirements.map((r) => (
                      <tr key={r.def.id}>
                        <td className="px-3.5 py-2.5 font-mono text-[11px] text-[#68746B]">
                          {r.def.code}
                        </td>
                        <td className="px-3.5 py-2.5 font-medium text-[#29352E]">
                          {r.def.title}
                          {r.blocker && (
                            <span className="ml-2 text-[10.5px] font-semibold text-[#B54D44]">
                              (Action needed)
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 capitalize text-[#68746B]">{r.status}</td>
                        <td className="px-3.5 py-2.5 font-mono text-[10.5px] text-[#68746B]">
                          {r.def.sourceIds.join(", ")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {conflicts.length > 0 && (
                <p className="text-[12.5px] text-[#B54D44]">
                  Mismatches recorded: {conflicts.map((c) => c.fieldId).join(", ")}.
                </p>
              )}
            </div>
          )}

          {tab === "draft" && (
            <div className="space-y-5">
              {!evaluation.canDraftMockSubmission ? (
                <p className="rounded-[12px] border border-[#B54D44]/25 bg-[#B54D44]/[0.07] p-5 text-[13px] text-[#B54D44]">
                  The practice form is paused until open questions are resolved or required details are provided.
                </p>
              ) : (
                evaluation.determinedPathway?.draftSections.map((sec) => (
                  <div key={sec.title}>
                    <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#68746B]">
                      {sec.title}
                    </h4>
                    <div className="grid grid-cols-1 border-l border-t border-[#E8E4D9] sm:grid-cols-2">
                      {sec.fields.map((f) => {
                        const def = pack.factFields.find((d) => d.id === f.factId);
                        const entry = f.factId ? facts[f.factId] : undefined;
                        const val =
                          f.fixedValue ??
                          (entry ? formatFactValue(entry.value, def?.unit) : null);
                        const missing = !val || val === "Not provided";
                        return (
                          <div
                            key={f.key}
                            className="border-b border-r border-[#E8E4D9] p-3"
                          >
                            <p className="text-[11px] text-[#68746B]">{f.label}</p>
                            <p
                              className={cn(
                                "mt-1 text-[13px] font-medium",
                                missing ? "text-[#A66B24]" : "text-[#29352E]"
                              )}
                            >
                              {missing ? "Still needed" : val}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "escalation" && (
            <div className="space-y-4">
              {triggeredEscalations.length === 0 ? (
                <p className="py-8 text-center text-[13px] text-[#68746B]">
                  No items need official clarification right now.
                </p>
              ) : (
                triggeredEscalations.map((esc) => (
                  <div key={esc.def.id} className="rounded-[12px] border border-[#E8E4D9] p-4">
                    <p className="font-mono text-[10.5px] font-semibold uppercase text-[#B54D44]">
                      {esc.def.code} · {esc.def.severity} — Ask: {esc.def.authorityBody}
                    </p>
                    <h4 className="mt-1 font-serif text-[16px] font-medium text-[#29352E]">
                      {esc.def.title}
                    </h4>
                    <p className="mt-1 text-[12.5px] text-[#68746B]">{esc.def.reasonEnglish}</p>
                    <ol className="mt-3 list-decimal space-y-1 pl-5 text-[12.5px] text-[#29352E]">
                      {esc.def.questionsForAuthority.map((q, i) => (
                        <li key={i}>{q}</li>
                      ))}
                    </ol>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
