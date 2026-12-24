"use client";

import { useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  Download,
  FileWarning,
  Printer,
  Sparkles,
  Upload,
} from "lucide-react";
import type {
  AuditEvent,
  FactConflict,
  FactEntry,
  FactValue,
  JourneyPack,
  PathwayEvaluation,
  RequirementStatus,
  UploadedDocRecord,
} from "@/types/pack";
import { cn, formatFactValue, PROVENANCE_HUMAN } from "@/lib/utils";

const STATUS_META: Record<RequirementStatus, { label: string; dot: string; pill: string }> = {
  applicable: { label: "Required", dot: "bg-[#0F766E]", pill: "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]" },
  conditional: { label: "Depends on case", dot: "bg-[#B45309]", pill: "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]" },
  unresolved: { label: "Needs check", dot: "bg-[#B91C1C]", pill: "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]" },
  inapplicable: { label: "Not needed", dot: "bg-[#A1A1AA]", pill: "border-[#E4E4E7] bg-[#F4F4F5] text-[#52525B]" },
};

const SAMPLE_DOCS = [
  {
    src: "/images/sample-sales-projection.jpg",
    fileName: "SwadGhar_Sales_Projection_FY26.jpg",
    title: "FY26 Sales Projection Sheet",
    caption: "Shows ₹1.65 Cr turnover — tests automatic amount reading & mismatch detection.",
  },
  {
    src: "/images/sample-herbal-label.jpg",
    fileName: "SwadGhar_Herbal_Laddoo_Label.jpg",
    title: "Ashwagandha Immunity Laddoo Label",
    caption: "Tests reading a product photo and flagging health-claim review.",
  },
];

/* ---------------- 1. RULES & REQUIREMENTS ---------------- */
export function ComplianceMatrixView({
  lang,
  evaluation,
  onOpenSource,
}: {
  lang: "hinglish" | "english";
  evaluation: PathwayEvaluation;
  onOpenSource: (id: string) => void;
}) {
  const [filter, setFilter] = useState<"all" | RequirementStatus | "blockers">("all");
  const [expandedRuleId, setExpandedRuleId] = useState<string | null>(null);

  const rows = evaluation.requirements.filter((r) => {
    if (filter === "all") return true;
    if (filter === "blockers") return r.blocker;
    return r.status === filter;
  });

  return (
    <div className="h-full overflow-y-auto px-4 py-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Visual Stages Banner */}
        <div className="overflow-hidden rounded-2xl border border-[#DCE2DF] bg-[#FAF8F3]">
          <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-12">
            <div className="p-5 md:col-span-5">
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#0F766E]">
                Business Size Guide (2026 Rules)
              </p>
              <h2 className="mt-1 font-serif text-[21px] font-semibold tracking-tight text-[#11181C]">
                Rules & Requirements
              </h2>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[#526063]">
                Home kitchens (up to ₹1.5 Cr), growing stores (₹1.5–₹50 Cr), and large or online cross-state brands each have their own checklist.
              </p>
            </div>
            <div className="h-36 md:col-span-7 md:h-40">
              <img
                src="/images/business-stages-banner.jpg"
                alt="Three progressive food business stages from home kitchen to storefront to warehouse"
                className="h-full w-full object-cover object-center"
              />
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[12.5px] text-[#526063]">
            Showing <strong className="text-[#11181C]">{rows.length}</strong> checks based on your business details.
          </p>
          <div className="flex flex-wrap gap-1 rounded-lg border border-[#E3E7E6] bg-white p-1">
            {(
              [
                { id: "all", label: "All" },
                { id: "applicable", label: "Required" },
                { id: "conditional", label: "Depends on case" },
                { id: "unresolved", label: "Needs check" },
                { id: "inapplicable", label: "Not needed" },
                { id: "blockers", label: "Missing step" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-[11.5px] font-medium transition",
                  filter === f.id
                    ? "bg-[#0F3D3E] text-white"
                    : "text-[#526063] hover:bg-[#F6F7F4] hover:text-[#11181C]"
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-xl border border-[#E3E7E6] bg-white">
          <table className="w-full min-w-[680px] border-collapse text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-[#E3E7E6] bg-[#F8FAF9] text-[11px] font-medium uppercase tracking-wider text-[#687378]">
                <th className="px-4 py-3">What is needed</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Ready?</th>
                <th className="px-4 py-3">Official Rule</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F4F3]">
              {rows.map((r) => {
                const st = STATUS_META[r.status];
                return (
                  <tr key={r.def.id} className="align-top transition hover:bg-[#FAFCFB]">
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#11181C]">{r.def.title}</span>
                        {r.blocker && (
                          <span className="rounded bg-[#FEF2F2] px-1.5 py-0.5 text-[10px] font-semibold text-[#991B1B]">
                            Missing step
                          </span>
                        )}
                      </div>
                      <p className="mt-1 max-w-xl text-[12px] leading-relaxed text-[#4B585B]">
                        {lang === "hinglish" ? r.def.descriptionHinglish : r.def.descriptionEnglish}
                      </p>
                      {(r.status === "applicable" || r.status === "conditional") && (
                        <p className="mt-1.5 text-[11.5px] text-[#687378]">
                          <span className="font-medium text-[#0F3D3E]">What to do:</span>{" "}
                          {lang === "hinglish" ? r.def.remediationHinglish : r.def.remediationEnglish}
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => setExpandedRuleId((prev) => (prev === r.def.id ? null : r.def.id))}
                        className="mt-2 text-[11px] font-medium text-[#0F3D3E] underline decoration-[#B8CECA] underline-offset-2"
                      >
                        {expandedRuleId === r.def.id ? "Hide why this applies" : "Why this applies"}
                      </button>
                      {expandedRuleId === r.def.id && (
                        <div className="mt-2 space-y-2 rounded-lg border border-[#E3E7E6] bg-[#FAFBFB] p-3 text-[11px] text-[#3F4E50]">
                          <div>
                            <p className="font-semibold text-[#11181C]">
                              Rule {r.trace.ruleId} → {r.trace.outcome}
                            </p>
                            <p className="mt-0.5 text-[#526063]">{r.trace.reason}</p>
                          </div>
                          {r.trace.evaluatedFacts.length > 0 && (
                            <div>
                              <p className="font-semibold text-[#11181C]">Evaluated facts:</p>
                              <div className="mt-1 flex flex-wrap gap-1">
                                {r.trace.evaluatedFacts.map((ef) => (
                                  <span
                                    key={ef.fieldId}
                                    className="rounded border border-[#DFE5E3] bg-white px-1.5 py-0.5 font-mono text-[10px]"
                                  >
                                    {ef.fieldId}: {ef.value === undefined ? "missing" : formatFactValue(ef.value)} ({ef.verificationStatus})
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                          {r.trace.phases && r.trace.phases.length > 0 ? (
                            <div className="space-y-1.5">
                              {r.trace.phases.map((ph) => {
                                const phaseBadge =
                                  ph.phase === "conditional_scope"
                                    ? ph.result === true
                                      ? "Further review required"
                                      : ph.result === false
                                      ? "Direct requirement"
                                      : "Needs check"
                                    : ph.result === true
                                    ? "Met"
                                    : ph.result === false
                                    ? "Not met"
                                    : "Unknown";
                                const badgeCls =
                                  ph.result === true
                                    ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                                    : ph.result === false
                                    ? ph.phase === "conditional_scope"
                                      ? "bg-[#F4F4F5] text-[#52525B] border-[#E4E4E7]"
                                      : "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]"
                                    : "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]";
                                return (
                                  <div
                                    key={ph.phase}
                                    className="rounded border border-[#E5EAE8] bg-white px-2.5 py-2"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-semibold text-[#11181C]">{ph.label}</span>
                                      <span
                                        className={cn(
                                          "rounded-full border px-1.5 py-0.5 text-[9.5px] font-semibold",
                                          badgeCls
                                        )}
                                      >
                                        {phaseBadge}
                                      </span>
                                    </div>
                                    {ph.satisfiedConditions.length > 0 && (
                                      <p className="mt-1 text-[#065F46]">
                                        <strong>Met:</strong> {ph.satisfiedConditions.join(" · ")}
                                      </p>
                                    )}
                                    {ph.unsatisfiedConditions.length > 0 && (
                                      <p className="mt-0.5 text-[#52525B]">
                                        <strong>Not met:</strong> {ph.unsatisfiedConditions.join(" · ")}
                                      </p>
                                    )}
                                    {ph.unknownConditions.length > 0 && (
                                      <p className="mt-0.5 text-[#92400E]">
                                        <strong>Unknown:</strong> {ph.unknownConditions.join(" · ")}
                                      </p>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <>
                              {r.trace.satisfiedConditions.length > 0 && (
                                <p className="text-[#065F46]">
                                  <strong>Met:</strong> {r.trace.satisfiedConditions.join(" · ")}
                                </p>
                              )}
                              {r.trace.unsatisfiedConditions.length > 0 && (
                                <p className="text-[#52525B]">
                                  <strong>Not met:</strong> {r.trace.unsatisfiedConditions.join(" · ")}
                                </p>
                              )}
                              {r.trace.unknownConditions.length > 0 && (
                                <p className="text-[#92400E]">
                                  <strong>Unknown / needs confirmation:</strong>{" "}
                                  {r.trace.unknownConditions.join(" · ")}
                                </p>
                              )}
                            </>
                          )}
                          {r.trace.sourceVersions.length > 0 && (
                            <div className="space-y-1">
                              <p className="font-semibold text-[#11181C]">Supporting sources:</p>
                              {r.trace.sourceVersions.map((sv) => (
                                <button
                                  key={sv.id}
                                  type="button"
                                  onClick={() => onOpenSource(sv.id)}
                                  className="block w-full rounded border border-[#D4DCD9] bg-white px-2 py-1 text-left text-[10.5px] text-[#0F3D3E] hover:bg-[#F2FAF7]"
                                >
                                  <span className="font-mono font-semibold">{sv.id}</span>{" "}
                                  <span>— {sv.title}</span>
                                  <span className="block text-[10px] text-[#526063]">
                                    Clause: {sv.sectionOrClause ?? "Not specified"} · Eff.: {sv.effectiveDate} · Status: {sv.versionStatus} · Verification: <strong>{sv.verificationStatus}</strong>
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium",
                          st.pill
                        )}
                      >
                        <span className={cn("h-1.5 w-1.5 rounded-full", st.dot)} />
                        {st.label}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-[12px] capitalize text-[#4B585B]">
                      {r.compliance === "not_applicable"
                        ? "—"
                        : r.compliance === "unmet"
                        ? "Not ready"
                        : r.compliance === "met"
                        ? "Done"
                        : "Pending"}
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => onOpenSource(r.def.sourceIds[0])}
                        className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#0F3D3E] underline decoration-[#B8CECA] underline-offset-2 hover:decoration-[#0F3D3E]"
                      >
                        <BookOpen className="h-3 w-3" />
                        Read rule
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Plain-language License Match Explanation */}
        <div className="rounded-xl border border-[#E3E7E6] bg-white">
          <div className="border-b border-[#E3E7E6] bg-[#F8FAF9] px-4 py-3">
            <h3 className="text-[13px] font-semibold text-[#11181C]">
              How we picked your license type
            </h3>
            <p className="text-[11.5px] text-[#687378]">
              We check each tier in order. If a key detail is missing or unclear, we wait for confirmation rather than guessing.
            </p>
          </div>
          <div className="divide-y divide-[#F1F4F3]">
            {evaluation.pathwayTrace.map((t) => {
              const selected = evaluation.determinedPathway?.id === t.pathwayId;
              return (
                <div
                  key={t.pathwayId}
                  className={cn(
                    "flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[12.5px]",
                    selected && "bg-[#F2FAF7]"
                  )}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#11181C]">{t.label}</span>
                      {selected && (
                        <span className="rounded bg-[#0F3D3E] px-1.5 py-0.5 text-[10px] font-medium text-white">
                          Best match
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11.5px] text-[#526063]">{t.matchedReason}</p>
                  </div>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                      t.result === true
                        ? "bg-[#ECFDF5] text-[#065F46]"
                        : t.result === false
                        ? "bg-[#F4F4F5] text-[#52525B]"
                        : "bg-[#FFFBEB] text-[#92400E]"
                    )}
                  >
                    {t.result === true
                      ? "Matches"
                      : t.result === false
                      ? "Does not apply"
                      : "More info needed"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- 2. DOCUMENTS (WITH INTERACTIVE SAMPLE IMAGES) ---------------- */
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
  const docs = evaluation.documents.filter((d) => d.status !== "inapplicable");
  const [loadingSample, setLoadingSample] = useState<string | null>(null);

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

  return (
    <div className="h-full overflow-y-auto px-4 py-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-serif text-[21px] font-semibold tracking-tight text-[#11181C]">
              Documents
            </h2>
            <p className="mt-0.5 text-[13px] text-[#526063]">
              Keep these papers ready for your application. Upload a photo or PDF to auto-read details and spot mismatches.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#0F3D3E] px-3 py-2 text-[12px] font-medium text-white transition hover:bg-[#165253]">
            <Upload className="h-3.5 w-3.5" />
            Upload Photo or PDF
            <input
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
        </div>

        {/* Interactive Sample Documents Gallery */}
        <div className="rounded-xl border border-[#E5E2D9] bg-[#FAF8F3] p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[12.5px] font-semibold text-[#11181C]">
                Try with sample documents
              </h3>
              <p className="text-[11.5px] text-[#6C6A61]">
                Click either sample image to scan it live and update your case automatically.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {SAMPLE_DOCS.map((s) => (
              <div
                key={s.fileName}
                className="flex flex-col overflow-hidden rounded-lg border border-[#DFDBD0] bg-white sm:flex-row"
              >
                <img
                  src={s.src}
                  alt={s.title}
                  className="h-32 w-full object-cover sm:h-auto sm:w-36"
                />
                <div className="flex flex-1 flex-col justify-between p-3">
                  <div>
                    <p className="text-[12.5px] font-semibold text-[#11181C]">{s.title}</p>
                    <p className="mt-1 text-[11.5px] leading-snug text-[#526063]">{s.caption}</p>
                  </div>
                  <button
                    type="button"
                    disabled={loadingSample === s.fileName}
                    onClick={() => trySampleImage(s.src, s.fileName)}
                    className="mt-2.5 inline-flex w-fit items-center gap-1.5 rounded-md border border-[#CBE0DC] bg-[#EAF4F2] px-2.5 py-1 text-[11px] font-medium text-[#0F3D3E] transition hover:bg-[#D5EBE6] disabled:opacity-50"
                  >
                    <Sparkles className="h-3 w-3" />
                    {loadingSample === s.fileName ? "Scanning..." : "Scan this sample"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Uploaded evidence records with confirm / remap controls */}
        {uploadedDocs.length > 0 && (
          <div className="overflow-hidden rounded-xl border border-[#E3E7E6] bg-white">
            <div className="border-b border-[#E3E7E6] bg-[#F8FAF9] px-4 py-2.5 text-[11px] font-medium uppercase tracking-wider text-[#687378]">
              Files You Added ({uploadedDocs.length})
            </div>
            <div className="divide-y divide-[#F1F4F3]">
              {uploadedDocs.map((d) => (
                <div key={d.id} className="space-y-2 px-4 py-3 text-[12.5px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-[#11181C]">{d.fileName}</span>
                      <span
                        className={cn(
                          "rounded-full border px-2 py-0.5 text-[10px] font-medium",
                          d.verificationStatus === "verified"
                            ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
                            : d.verificationStatus === "mapped_unverified"
                            ? "border-[#D8E0F0] bg-[#F1F4FA] text-[#2C4A7C]"
                            : "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]"
                        )}
                      >
                        {d.verificationStatus === "verified"
                          ? "Confirmed"
                          : d.verificationStatus === "mapped_unverified"
                          ? "Mapped (unverified)"
                          : "Confirm type"}
                      </span>
                      {d.mode && (
                        <span className="text-[10px] text-[#8B979B]">
                          {d.mode === "gemini" ? "Live AI" : "Offline fallback"}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <select
                        aria-label={`Document type for ${d.fileName}`}
                        value={d.docTypeId}
                        onChange={(e) => onUpdateDocType(d.id, e.target.value, false)}
                        className="max-w-[210px] rounded border border-[#DCE2E0] bg-white px-2 py-1 text-[11px] text-[#11181C]"
                      >
                        <option value="general">Unassigned / General</option>
                        {pack.documents.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.hinglishName}
                          </option>
                        ))}
                      </select>
                      {d.docTypeId !== "general" && d.verificationStatus !== "verified" && (
                        <button
                          type="button"
                          onClick={() => onUpdateDocType(d.id, d.docTypeId, true)}
                          className="rounded border border-[#CBE0DC] bg-[#EAF4F2] px-2 py-1 text-[11px] font-medium text-[#0F3D3E] hover:bg-[#D5EBE6]"
                        >
                          Confirm Ready
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-[12px] text-[#526063]">{d.extractedSummary}</p>
                  {d.warning && (
                    <p className="text-[11px] text-[#92400E]">{d.warning}</p>
                  )}
                  {d.conflictsDetected.length > 0 && (
                    <p className="inline-flex items-center gap-1.5 rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-medium text-[#991B1B]">
                      <FileWarning className="h-3 w-3" />
                      Mismatch found: {d.conflictsDetected.join("; ")}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Checklist Table */}
        <div className="overflow-x-auto rounded-xl border border-[#E3E7E6] bg-white">
          <table className="w-full min-w-[680px] border-collapse text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-[#E3E7E6] bg-[#F8FAF9] text-[11px] font-medium uppercase tracking-wider text-[#687378]">
                <th className="px-4 py-3">Document</th>
                <th className="px-4 py-3">Needed?</th>
                <th className="px-4 py-3">File Type</th>
                <th className="px-4 py-3">Rule</th>
                <th className="px-4 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F4F3]">
              {docs.map((d) => {
                const st = STATUS_META[d.status];
                return (
                  <tr key={d.def.id} className="align-top transition hover:bg-[#FAFCFB]">
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-[#11181C]">
                        {lang === "hinglish" ? d.def.hinglishName : d.def.name}
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-[#526063]">
                        {lang === "hinglish" ? d.def.purposeHinglish : d.def.purposeEnglish}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium",
                          st.pill
                        )}
                      >
                        <span className={cn("h-1.5 w-1.5 rounded-full", st.dot)} />
                        {st.label}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-[11.5px] text-[#687378]">
                      {d.def.maxSizeNote}
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => onOpenSource(d.def.sourceIds[0])}
                        className="text-[11.5px] font-medium text-[#0F3D3E] underline decoration-[#B8CECA] underline-offset-2"
                      >
                        View
                      </button>
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onToggleMockDoc(d.def.id, d.def.name)}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11.5px] font-medium transition",
                          d.uploaded
                            ? "border-[#99CDC4] bg-[#EAF4F2] text-[#0F3D3E]"
                            : "border-[#DCE2E0] bg-white text-[#4B585B] hover:bg-[#F6F7F4]"
                        )}
                      >
                        {d.uploaded ? (
                          <>
                            <Check className="h-3 w-3" /> Ready
                          </>
                        ) : (
                          "I have this"
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ---------------- 3. PRACTICE FORM ---------------- */
export function MockDraftView({
  pack,
  facts,
  evaluation,
  onDownloadJson,
  onPrint,
}: {
  pack: JourneyPack;
  facts: Record<string, FactEntry>;
  evaluation: PathwayEvaluation;
  onDownloadJson: () => void;
  onPrint: () => void;
}) {
  const pw = evaluation.determinedPathway;

  return (
    <div className="h-full overflow-y-auto px-4 py-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-[21px] font-semibold tracking-tight text-[#11181C]">
              Practice Application Form
            </h2>
            <p className="mt-0.5 text-[13px] text-[#526063]">
              Pre-filled from your answers so you can review everything before visiting the official portal.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onDownloadJson}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE2E0] bg-white px-3 py-1.5 text-[12px] font-medium text-[#11181C] hover:bg-[#F6F7F4]"
            >
              <Download className="h-3.5 w-3.5" />
              Save File
            </button>
            <button
              type="button"
              onClick={onPrint}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0F3D3E] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#165253]"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / PDF
            </button>
          </div>
        </div>

        <div className="print-container rounded-xl border border-[#DCD8CD] bg-white p-6 shadow-xs sm:p-8">
          <div className="-mx-6 -mt-6 mb-6 flex flex-wrap items-start justify-between gap-3 rounded-t-xl border-b border-[#E5E0D3] bg-[#FBF9F4] px-6 py-5 sm:-mx-8 sm:-mt-8 sm:px-8">
            <div>
              <p className="text-[10.5px] font-semibold uppercase tracking-widest text-[#7A7567]">
                Practice Worksheet · Not Sent to Government
              </p>
              <h3 className="mt-1 font-serif text-[20px] font-bold text-[#11181C]">
                {pw ? pw.formName : "Application Form — Need More Details"}
              </h3>
              <p className="text-[12px] text-[#526063]">{pw?.authority ?? pack.authority}</p>
            </div>
            <span className="rounded border border-[#C28120] bg-[#FFFBEB] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#92400E]">
              DRAFT ONLY
            </span>
          </div>

          {!evaluation.canDraftMockSubmission ? (
            <div className="my-8 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-6 text-center">
              <AlertCircle className="mx-auto h-6 w-6 text-[#991B1B]" />
              <p className="mt-2 text-[13px] font-semibold text-[#991B1B]">
                Paused until open questions are resolved
              </p>
              <p className="mt-1 text-[12px] text-[#7F1D1D]">
                {pw
                  ? "An item needs clarification from an official first. See the Needs Official Help tab."
                  : "Answer a few quick questions in Help Desk so we can prepare the right form."}
              </p>
            </div>
          ) : (
            <div className="mt-6 space-y-6">
              {pw?.draftSections.map((sec) => (
                <div key={sec.title}>
                  <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#526063]">
                    {sec.title}
                  </h4>
                  <div className="grid grid-cols-1 border-l border-t border-[#E3E7E6] sm:grid-cols-2">
                    {sec.fields.map((f) => {
                      const def = pack.factFields.find((d) => d.id === f.factId);
                      const entry = f.factId ? facts[f.factId] : undefined;
                      const val =
                        f.fixedValue ??
                        (entry ? formatFactValue(entry.value, def?.unit) : null);
                      const missing = !val || val === "Not provided";
                      return (
                        <div key={f.key} className="border-b border-r border-[#E3E7E6] p-3">
                          <p className="text-[10.5px] font-medium text-[#687378]">{f.label}</p>
                          <p
                            className={cn(
                              "mt-1 text-[12.5px] font-medium",
                              missing
                                ? "text-[#B45309]"
                                : entry?.ambiguous
                                ? "text-[#991B1B]"
                                : "text-[#11181C]"
                            )}
                          >
                            {missing ? "Still needed" : val}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {evaluation.blockers.length > 0 && evaluation.canDraftMockSubmission && (
            <div className="mt-6 border-t border-[#E3E7E6] pt-4 text-[12px] text-[#991B1B]">
              <strong>Complete these before official filing:</strong>{" "}
              {evaluation.blockers.map((b) => b.def.title).join(", ")}.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------- 4. BUSINESS DETAILS & HISTORY ---------------- */
export function AuditFactsView({
  pack,
  facts,
  conflicts,
  auditLog,
  onUpdateFact,
  onConfirmFact,
  onResolveConflict,
  onRequestClarification,
}: {
  pack: JourneyPack;
  facts: Record<string, FactEntry>;
  conflicts: FactConflict[];
  auditLog: AuditEvent[];
  onUpdateFact: (fieldId: string, value: FactValue) => void;
  onConfirmFact: (fieldId: string) => void;
  onResolveConflict: (id: string, acceptIncoming: boolean) => void;
  onRequestClarification: (id: string) => void;
}) {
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
        raw.split(",").map((s) => s.trim()).filter(Boolean)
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

  return (
    <div className="h-full overflow-y-auto px-4 py-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h2 className="font-serif text-[21px] font-semibold tracking-tight text-[#11181C]">
            Business Details
          </h2>
          <p className="mt-0.5 text-[13px] text-[#526063]">
            Update any answer below and your recommended license and checklist refresh right away.
          </p>
        </div>

        {openConflicts.length > 0 && (
          <div className="rounded-xl border border-[#FECACA] bg-white">
            <div className="border-b border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-[12px] font-semibold text-[#991B1B]">
              Details that don&apos;t match ({openConflicts.length})
            </div>
            <div className="divide-y divide-[#F1F4F3]">
              {openConflicts.map((c) => (
                <div key={c.id} className="space-y-2 px-4 py-3.5 text-[12px]">
                  <p className="font-medium text-[#11181C]">{c.note}</p>
                  <div className="grid grid-cols-1 gap-2 rounded-lg bg-[#FAFBFB] p-2.5 text-[11px] sm:grid-cols-2">
                    <div>
                      <p className="font-semibold text-[#3F4E50]">Existing ({c.existingVerificationStatus ?? c.existingProvenance})</p>
                      <p className="font-mono text-[#11181C]">{formatFactValue(c.existingValue)}</p>
                      <p className="text-[#687378]">
                        Source: {c.existingSourceRef ?? c.existingProvenance}
                        {c.existingConfidence !== undefined ? ` · ${Math.round(c.existingConfidence * 100)}%` : ""}
                      </p>
                      {c.existingQuote && <p className="truncate text-[#8B979B]">&ldquo;{c.existingQuote}&rdquo;</p>}
                    </div>
                    <div>
                      <p className="font-semibold text-[#991B1B]">Incoming ({c.incomingVerificationStatus ?? c.incomingProvenance})</p>
                      <p className="font-mono text-[#11181C]">{formatFactValue(c.incomingValue)}</p>
                      <p className="text-[#687378]">
                        Source: {c.incomingSourceRef ?? c.incomingProvenance}
                        {c.incomingConfidence !== undefined ? ` · ${Math.round(c.incomingConfidence * 100)}%` : ""}
                      </p>
                      {c.incomingQuote && <p className="truncate text-[#8B979B]">&ldquo;{c.incomingQuote}&rdquo;</p>}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onResolveConflict(c.id, false)}
                      className="rounded-md border border-[#DCE2E0] px-2.5 py-1 text-[11.5px] font-medium text-[#4B585B] hover:bg-[#F6F7F4]"
                    >
                      Keep existing ({formatFactValue(c.existingValue)})
                    </button>
                    <button
                      type="button"
                      onClick={() => onResolveConflict(c.id, true)}
                      className="rounded-md bg-[#0F3D3E] px-2.5 py-1 text-[11.5px] font-medium text-white hover:bg-[#165253]"
                    >
                      Accept new ({formatFactValue(c.incomingValue)})
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestClarification(c.id)}
                      className="rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 text-[11.5px] font-medium text-[#92400E] hover:bg-[#FEF3C7]"
                    >
                      Request clarification
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
          <div className="overflow-hidden rounded-xl border border-[#E3E7E6] bg-white xl:col-span-3">
            <div className="border-b border-[#E3E7E6] bg-[#F8FAF9] px-4 py-2.5 text-[11px] font-medium uppercase tracking-wider text-[#687378]">
              Your Answers
            </div>
            <div className="divide-y divide-[#F1F4F3]">
              {pack.factFields.map((field) => {
                const entry = facts[field.id];
                return (
                  <div
                    key={field.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-[12.5px]"
                  >
                    <div className="min-w-[180px] flex-1">
                      <p className="font-medium text-[#11181C]">
                        {field.label}
                        {entry?.verificationStatus === "CONFLICTED" && (
                          <span className="ml-2 rounded bg-[#FEF2F2] px-1.5 py-0.5 text-[10px] font-semibold text-[#991B1B]">
                            Conflicted
                          </span>
                        )}
                        {entry?.verificationStatus === "NEEDS_CLARIFICATION" && (
                          <span className="ml-2 rounded bg-[#FFFBEB] px-1.5 py-0.5 text-[10px] font-medium text-[#92400E]">
                            Needs clarification
                          </span>
                        )}
                        {entry?.verificationStatus === "USER_CONFIRMED" && (
                          <span className="ml-2 rounded bg-[#ECFDF5] px-1.5 py-0.5 text-[10px] font-medium text-[#065F46]">
                            User confirmed
                          </span>
                        )}
                        {entry?.verificationStatus === "DOCUMENT_SUPPORTED" && (
                          <span className="ml-2 rounded bg-[#F1F4FA] px-1.5 py-0.5 text-[10px] font-medium text-[#2C4A7C]">
                            Document supported
                          </span>
                        )}
                        {entry?.verificationStatus === "EXTRACTED" && (
                          <span className="ml-2 rounded bg-[#F4F5F6] px-1.5 py-0.5 text-[10px] font-medium text-[#52525B]">
                            Extracted
                          </span>
                        )}
                      </p>
                      {entry && (
                        <p className="truncate text-[11px] text-[#8B979B]">
                          {PROVENANCE_HUMAN[entry.provenance] ?? "Saved"}
                          {` · ${Math.round(entry.confidence * 100)}%`}
                          {entry.previousValue !== undefined
                            ? ` · prev: ${formatFactValue(entry.previousValue, field.unit)}`
                            : ""}
                          {entry.evidenceQuote ? ` · "${entry.evidenceQuote}"` : ""}
                        </p>
                      )}
                      {entry?.ambiguityReason && (
                        <p className="text-[11px] text-[#991B1B]">{entry.ambiguityReason}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {entry?.needsConfirmation && (
                        <button
                          type="button"
                          onClick={() => onConfirmFact(field.id)}
                          className="rounded border border-[#CBE0DC] bg-[#EAF4F2] px-2 py-1 text-[10.5px] font-medium text-[#0F3D3E] hover:bg-[#D5EBE6]"
                        >
                          Confirm
                        </button>
                      )}
                      {field.type === "boolean" ? (
                        <select
                          aria-label={field.label}
                          value={
                            entry?.value === true
                              ? "true"
                              : entry?.value === false
                              ? "false"
                              : ""
                          }
                          onChange={(e) => {
                            if (e.target.value !== "") onUpdateFact(field.id, e.target.value === "true");
                          }}
                          className="rounded-md border border-[#DCE2E0] bg-white px-2 py-1 text-[11.5px] text-[#11181C]"
                        >
                          <option value="">Not answered</option>
                          <option value="true">Yes</option>
                          <option value="false">No</option>
                        </select>
                      ) : field.type === "enum" && field.options ? (
                        <select
                          aria-label={field.label}
                          value={entry?.value ? String(entry.value) : ""}
                          onChange={(e) => {
                            if (e.target.value) onUpdateFact(field.id, e.target.value);
                          }}
                          className="max-w-[180px] rounded-md border border-[#DCE2E0] bg-white px-2 py-1 text-[11.5px] text-[#11181C]"
                        >
                          <option value="">Not answered</option>
                          {field.options.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <form
                          className="flex items-center gap-1"
                          onSubmit={(e) => {
                            e.preventDefault();
                            commitTextOrNumber(field.id, field.type as "string" | "number" | "string_array");
                          }}
                        >
                          <input
                            type={field.type === "number" ? "number" : "text"}
                            aria-label={field.label}
                            value={
                              draftInputs[field.id] !== undefined
                                ? draftInputs[field.id]
                                : entry?.value !== undefined && entry?.value !== null
                                ? String(entry.value)
                                : ""
                            }
                            onChange={(e) =>
                              setDraftInputs((prev) => ({ ...prev, [field.id]: e.target.value }))
                            }
                            placeholder={field.unit === "INR" ? "INR amount" : "Enter value"}
                            className="w-[140px] rounded-md border border-[#DCE2E0] bg-white px-2 py-1 font-mono text-[11.5px] text-[#11181C] focus:border-[#0F3D3E] focus:outline-none"
                          />
                          {draftInputs[field.id] !== undefined && (
                            <button
                              type="submit"
                              className="rounded-md bg-[#0F3D3E] px-2 py-1 text-[10.5px] font-medium text-white hover:bg-[#165253]"
                            >
                              Save
                            </button>
                          )}
                        </form>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#E3E7E6] bg-white xl:col-span-2">
            <div className="border-b border-[#E3E7E6] bg-[#F8FAF9] px-4 py-2.5 text-[11px] font-medium uppercase tracking-wider text-[#687378]">
              Change History ({auditLog.length})
            </div>
            <div className="max-h-[540px] divide-y divide-[#F1F4F3] overflow-y-auto">
              {auditLog.length === 0 ? (
                <p className="px-4 py-8 text-center text-[12px] text-[#8B979B]">
                  No changes recorded yet.
                </p>
              ) : (
                [...auditLog].reverse().map((ev) => (
                  <div key={ev.id} className="px-4 py-3 text-[12px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-[#0F3D3E]">
                        {ev.summary}
                      </span>
                      <span className="font-mono text-[10px] text-[#8B979B]">
                        {new Date(ev.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    {(ev.before || ev.after) && (
                      <p className="mt-0.5 font-mono text-[10.5px] text-[#687378]">
                        {ev.before ?? "—"} → {ev.after ?? "—"}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- 5. NEEDS OFFICIAL HELP ---------------- */
export function EscalationsView({
  lang,
  evaluation,
  onOpenSource,
}: {
  lang: "hinglish" | "english";
  evaluation: PathwayEvaluation;
  onOpenSource: (id: string) => void;
}) {
  const triggered = evaluation.escalations.filter((e) => e.triggered);

  return (
    <div className="h-full overflow-y-auto px-4 py-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-5">
        <div>
          <h2 className="font-serif text-[21px] font-semibold tracking-tight text-[#11181C]">
            Needs Official Help
          </h2>
          <p className="mt-0.5 text-[13px] text-[#526063]">
            Questions we cannot decide automatically — take this ready checklist to the food safety officer or helpdesk.
          </p>
        </div>

        {triggered.length === 0 ? (
          <div className="rounded-xl border border-[#E3E7E6] bg-white p-10 text-center">
            <CheckCircle2 className="mx-auto h-7 w-7 text-[#0F766E]" />
            <p className="mt-2.5 text-[13.5px] font-semibold text-[#11181C]">
              All clear for now
            </p>
            <p className="mt-1 text-[12.5px] text-[#526063]">
              If your product needs special review or a paper is missing, it will appear right here.
            </p>
          </div>
        ) : (
          triggered.map((esc) => (
            <div key={esc.def.id} className="rounded-xl border border-[#E3E7E6] bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F4F3] pb-3">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold",
                      esc.def.severity === "critical"
                        ? "bg-[#FEF2F2] text-[#991B1B]"
                        : "bg-[#FFFBEB] text-[#92400E]"
                    )}
                  >
                    {esc.def.severity === "critical" ? "Action required" : "Check recommended"}
                  </span>
                  <h3 className="text-[14px] font-semibold text-[#11181C]">{esc.def.title}</h3>
                </div>
                <span className="text-[11.5px] text-[#687378]">
                  Ask: {esc.def.authorityBody}
                </span>
              </div>

              <p className="mt-3 text-[13px] leading-relaxed text-[#3F4E50]">
                {lang === "hinglish" ? esc.def.reasonHinglish : esc.def.reasonEnglish}
              </p>

              <div className="mt-4 rounded-lg bg-[#FAF8F3] p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6C6A61]">
                  What to ask the officer
                </p>
                <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-[12.5px] text-[#11181C]">
                  {esc.def.questionsForAuthority.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ol>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {esc.def.sourceIds.map((sid) => (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => onOpenSource(sid)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0F3D3E] underline decoration-[#B8CECA] underline-offset-2"
                  >
                    <BookOpen className="h-3 w-3" />
                    Read official rule
                  </button>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
