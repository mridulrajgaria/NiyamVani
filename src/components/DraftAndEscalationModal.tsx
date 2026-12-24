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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/30 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="print-container flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-[#E3E7E6] bg-[#FAF8F3] px-6 py-4">
          <div>
            <h2 className="font-serif text-[18px] font-semibold tracking-tight text-[#11181C]">
              Download Your Summary
            </h2>
            <p className="text-[12px] text-[#64748B]">
              {pack.title} · Practice & preparation copy only
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={downloadJson}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-3 py-1.5 text-[12px] font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
            >
              <Download className="h-3.5 w-3.5" />
              JSON
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0F3D3E] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#165253]"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-[#94A3B8] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="no-print flex border-b border-[#E5E7EB] bg-[#F8FAFC] px-6">
          {[
            { id: "pack", label: "Overview" },
            { id: "draft", label: "Practice Form" },
            { id: "escalation", label: `Official Help (${triggeredEscalations.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={cn(
                "border-b-2 px-4 py-2.5 text-[12px] font-medium transition",
                tab === t.id
                  ? "border-[#0F3D3E] text-[#0F3D3E]"
                  : "border-transparent text-[#687378] hover:text-[#11181C]"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="border-b border-[#E5E7EB] bg-[#FFFBEB] px-6 py-2 text-[11px] font-medium text-[#92400E]">
          PRACTICE COPY ONLY — This is not submitted to the government and is not an official approval.
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {tab === "pack" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5E7EB] pb-4">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#94A3B8]">
                    Recommended Pathway
                  </p>
                  <h3 className="mt-1 text-[20px] font-semibold text-[#0F172A]">
                    {evaluation.determinedPathway?.label ?? "Unresolved — Clarification Required"}
                  </h3>
                  <p className="text-[12.5px] text-[#64748B]">
                    {evaluation.determinedPathway?.formName ?? "Pending facts"} ·{" "}
                    {evaluation.determinedPathway?.authority ?? pack.authority}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-[#64748B]">Readiness</p>
                  <p className="text-[28px] font-semibold tabular-nums text-[#0F172A]">
                    {evaluation.readinessScore}%
                  </p>
                </div>
              </div>

              <div className="overflow-hidden rounded-lg border border-[#E5E7EB]">
                <table className="w-full text-left text-[12px]">
                  <thead className="bg-[#F8FAFC] text-[10.5px] uppercase text-[#64748B]">
                    <tr>
                      <th className="px-3 py-2">Code</th>
                      <th className="px-3 py-2">Requirement</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Source</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {evaluation.requirements.map((r) => (
                      <tr key={r.def.id}>
                        <td className="px-3 py-2 font-mono text-[11px] text-[#64748B]">{r.def.code}</td>
                        <td className="px-3 py-2 font-medium text-[#0F172A]">
                          {r.def.title}
                          {r.blocker && (
                            <span className="ml-2 text-[10px] font-semibold text-[#991B1B]">
                              (Blocker)
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 capitalize text-[#475569]">{r.status}</td>
                        <td className="px-3 py-2 font-mono text-[10.5px] text-[#64748B]">
                          {r.def.sourceIds.join(", ")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {conflicts.length > 0 && (
                <p className="text-[12px] text-[#991B1B]">
                  Open conflicts logged: {conflicts.map((c) => c.fieldId).join(", ")}.
                </p>
              )}
            </div>
          )}

          {tab === "draft" && (
            <div className="space-y-5">
              {!evaluation.canDraftMockSubmission ? (
                <p className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-5 text-[12.5px] text-[#991B1B]">
                  Mock draft is held back because a critical escalation is active or required pathway facts are incomplete.
                </p>
              ) : (
                evaluation.determinedPathway?.draftSections.map((sec) => (
                  <div key={sec.title}>
                    <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                      {sec.title}
                    </h4>
                    <div className="grid grid-cols-1 border-l border-t border-[#E5E7EB] sm:grid-cols-2">
                      {sec.fields.map((f) => {
                        const def = pack.factFields.find((d) => d.id === f.factId);
                        const entry = f.factId ? facts[f.factId] : undefined;
                        const val =
                          f.fixedValue ??
                          (entry ? formatFactValue(entry.value, def?.unit) : null);
                        const missing = !val || val === "Not provided";
                        return (
                          <div key={f.key} className="border-b border-r border-[#E5E7EB] p-3">
                            <p className="text-[10.5px] text-[#64748B]">{f.label}</p>
                            <p
                              className={cn(
                                "mt-1 text-[12.5px] font-medium",
                                missing ? "font-mono text-[#B45309]" : "text-[#0F172A]"
                              )}
                            >
                              {missing ? "[Pending verification]" : val}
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
                <p className="py-8 text-center text-[13px] text-[#64748B]">
                  No active escalations.
                </p>
              ) : (
                triggeredEscalations.map((esc) => (
                  <div key={esc.def.id} className="rounded-lg border border-[#E5E7EB] p-4">
                    <p className="font-mono text-[10.5px] font-semibold uppercase text-[#991B1B]">
                      {esc.def.code} · {esc.def.severity} — To: {esc.def.authorityBody}
                    </p>
                    <h4 className="mt-1 text-[14px] font-semibold text-[#0F172A]">{esc.def.title}</h4>
                    <p className="mt-1 text-[12.5px] text-[#475569]">{esc.def.reasonEnglish}</p>
                    <ol className="mt-3 list-decimal space-y-1 pl-5 text-[12px] text-[#0F172A]">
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
