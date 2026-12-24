"use client";

import { ExternalLink, X } from "lucide-react";
import type { SourceClause } from "@/types/pack";
import { cn } from "@/lib/utils";

interface SourceDrawerProps {
  source: SourceClause | null;
  onClose: () => void;
}

const VERSION_BADGE: Record<string, string> = {
  current: "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]",
  amended: "border-[#C7D2FE] bg-[#EEF2FF] text-[#3730A3]",
  superseded: "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]",
  pending_verification: "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]",
};

const VERIF_BADGE: Record<string, string> = {
  VERIFIED: "bg-[#0F3D3E] text-white",
  PARTIAL: "bg-[#E2E8F0] text-[#334155]",
  UNVERIFIED: "bg-[#FEF3C7] text-[#92400E]",
  LEGAL_REVIEW_REQUIRED: "bg-[#FEE2E2] text-[#991B1B]",
};

export function SourceDrawer({ source, onClose }: SourceDrawerProps) {
  if (!source) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-end bg-[#0F172A]/25 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Official source reference"
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l border-[#E5E7EB] bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-[#E3E7E6] bg-[#FAF8F3] px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10.5px] font-medium text-[#0F3D3E]">
                {source.id}
              </span>
              {source.versionStatus && (
                <span
                  className={cn(
                    "rounded-full border px-2 py-0.5 text-[9.5px] font-semibold uppercase",
                    VERSION_BADGE[source.versionStatus] ?? VERSION_BADGE.current
                  )}
                >
                  {source.versionStatus.replace("_", " ")}
                </span>
              )}
              {source.verificationStatus && (
                <span
                  className={cn(
                    "rounded px-1.5 py-0.5 text-[9.5px] font-semibold",
                    VERIF_BADGE[source.verificationStatus] ?? VERIF_BADGE.UNVERIFIED
                  )}
                >
                  {source.verificationStatus.replace(/_/g, " ")}
                </span>
              )}
            </div>
            <h3 className="mt-1.5 font-serif text-[16px] font-semibold leading-snug text-[#11181C]">
              {source.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-[#94A3B8] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            aria-label="Close reference"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <dl className="grid grid-cols-1 gap-2.5 rounded-lg border border-[#E5E7EB] bg-[#FAFBFB] p-3.5 text-[12px]">
            <div>
              <dt className="text-[10px] font-medium uppercase tracking-wider text-[#94A3B8]">
                Official Citation
              </dt>
              <dd className="mt-0.5 font-medium text-[#0F172A]">{source.citation}</dd>
            </div>
            {source.documentNumber && (
              <div>
                <dt className="text-[10px] font-medium uppercase tracking-wider text-[#94A3B8]">
                  Document / File No.
                </dt>
                <dd className="mt-0.5 font-mono text-[11px] text-[#0F3D3E]">
                  {source.documentNumber}
                </dd>
              </div>
            )}
            {source.sectionOrClause && (
              <div>
                <dt className="text-[10px] font-medium uppercase tracking-wider text-[#94A3B8]">
                  Regulation / Clause / Schedule
                </dt>
                <dd className="mt-0.5 text-[#334155]">{source.sectionOrClause}</dd>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2 border-t border-[#EAEEEC] pt-2">
              {source.authorityTier && (
                <div>
                  <dt className="text-[10px] uppercase text-[#94A3B8]">Authority Tier</dt>
                  <dd className="capitalize text-[#0F172A]">{source.authorityTier.replace("_", " ")}</dd>
                </div>
              )}
              <div>
                <dt className="text-[10px] uppercase text-[#94A3B8]">Effective Date</dt>
                <dd className="font-mono text-[11px] text-[#0F172A]">{source.effectiveDate}</dd>
              </div>
              {source.publicationDate && (
                <div>
                  <dt className="text-[10px] uppercase text-[#94A3B8]">Published</dt>
                  <dd className="font-mono text-[11px] text-[#334155]">{source.publicationDate}</dd>
                </div>
              )}
              {source.lastVerifiedDate && (
                <div>
                  <dt className="text-[10px] uppercase text-[#94A3B8]">Last Verified</dt>
                  <dd className="font-mono text-[11px] text-[#334155]">{source.lastVerifiedDate}</dd>
                </div>
              )}
              {source.supersededDate && (
                <div className="col-span-2">
                  <dt className="text-[10px] uppercase text-[#991B1B]">Superseded Date</dt>
                  <dd className="font-mono text-[11px] text-[#991B1B]">
                    {source.supersededDate}
                    {source.supersededBy ? ` (replaced by ${source.supersededBy})` : ""}
                  </dd>
                </div>
              )}
            </div>
          </dl>

          <div>
            <p className="text-[10.5px] font-medium uppercase tracking-wider text-[#94A3B8]">
              Verified Summary Excerpt
            </p>
            <blockquote className="mt-2 border-l-2 border-[#0F3D3E] bg-[#F7FAF9] py-2.5 pl-4 pr-3 font-serif text-[13.5px] leading-relaxed text-[#253236]">
              {source.excerpt}
            </blockquote>
          </div>

          {source.legacyNote && (
            <div className="rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] p-3.5 text-[12px] text-[#475569]">
              <p className="font-semibold text-[#0F172A]">Version Change Note</p>
              <p className="mt-1 leading-relaxed">{source.legacyNote}</p>
            </div>
          )}

          <a
            href={source.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] px-3 py-2 text-[12px] font-medium text-[#0F172A] transition hover:bg-[#F8FAFC]"
          >
            Visit official government portal
            <ExternalLink className="h-3.5 w-3.5 text-[#64748B]" />
          </a>
        </div>
      </div>
    </div>
  );
}
