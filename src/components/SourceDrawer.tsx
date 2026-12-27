"use client";

import { useEffect } from "react";
import { ExternalLink, X } from "lucide-react";
import type { SourceClause } from "@/types/pack";
import { cn } from "@/lib/utils";

interface SourceDrawerProps {
  source: SourceClause | null;
  lang?: "hinglish" | "english";
  onClose: () => void;
}

const VERSION_BADGE: Record<string, string> = {
  current: "border-[#28734D]/25 bg-[#28734D]/10 text-[#28734D]",
  amended: "border-[#476B82]/25 bg-[#476B82]/10 text-[#476B82]",
  superseded: "border-[#B54D44]/25 bg-[#B54D44]/10 text-[#B54D44]",
  pending_verification: "border-[#A66B24]/25 bg-[#A66B24]/10 text-[#A66B24]",
};

const VERIF_BADGE: Record<string, string> = {
  VERIFIED: "bg-[#214B3B] text-[#FFFEFA]",
  PARTIAL: "bg-[#476B82]/15 text-[#476B82]",
  UNVERIFIED: "bg-[#A66B24]/15 text-[#A66B24]",
  LEGAL_REVIEW_REQUIRED: "bg-[#B54D44]/12 text-[#B54D44]",
};

export function SourceDrawer({ source, lang = "english", onClose }: SourceDrawerProps) {
  const isHi = lang !== "english";
  useEffect(() => {
    if (!source) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [source, onClose]);

  if (!source) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-end bg-[#29352E]/30 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Official source reference"
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l border-[#E8E4D9] bg-[#FFFEFA] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-[#E8E4D9] bg-[#F6F3EB] px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10.5px] font-medium text-[#214B3B]">
                {source.id}
              </span>
              {source.versionStatus && (
                <span
                  className={cn(
                    "rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase",
                    VERSION_BADGE[source.versionStatus] ?? VERSION_BADGE.current
                  )}
                >
                  {source.versionStatus.replace("_", " ")}
                </span>
              )}
              {source.verificationStatus && (
                <span
                  className={cn(
                    "rounded-md px-1.5 py-0.5 text-[10px] font-semibold",
                    VERIF_BADGE[source.verificationStatus] ?? VERIF_BADGE.UNVERIFIED
                  )}
                >
                  {source.verificationStatus.replace(/_/g, " ")}
                </span>
              )}
            </div>
            <h3 className="mt-2 font-serif text-[18px] font-medium leading-snug text-[#29352E]">
              {source.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[8px] p-1.5 text-[#68746B] transition hover:bg-[#E8E4D9]/60 hover:text-[#29352E]"
            aria-label="Close reference"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <dl className="grid grid-cols-1 gap-3 rounded-[12px] border border-[#E8E4D9] bg-[#F6F3EB]/60 p-4 text-[12.5px]">
            <div>
              <dt className="text-[10.5px] font-medium uppercase tracking-wider text-[#68746B]">
                {isHi ? "आधिकारिक संदर्भ" : "Official Citation"}
              </dt>
              <dd className="mt-0.5 font-medium text-[#29352E]">{source.citation}</dd>
            </div>
            {source.documentNumber && (
              <div>
                <dt className="text-[10.5px] font-medium uppercase tracking-wider text-[#68746B]">
                  {isHi ? "दस्तावेज़ / फ़ाइल संख्या" : "Document / File No."}
                </dt>
                <dd className="mt-0.5 font-mono text-[11.5px] text-[#214B3B]">
                  {source.documentNumber}
                </dd>
              </div>
            )}
            {source.sectionOrClause && (
              <div>
                <dt className="text-[10.5px] font-medium uppercase tracking-wider text-[#68746B]">
                  {isHi ? "नियम / धारा / अनुसूची" : "Regulation / Clause / Schedule"}
                </dt>
                <dd className="mt-0.5 text-[#29352E]">{source.sectionOrClause}</dd>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 border-t border-[#E8E4D9] pt-2.5">
              {source.authorityTier && (
                <div>
                  <dt className="text-[10px] uppercase tracking-wider text-[#68746B]">
                    {isHi ? "प्राधिकरण स्तर" : "Authority Tier"}
                  </dt>
                  <dd className="mt-0.5 capitalize text-[#29352E]">
                    {source.authorityTier.replace("_", " ")}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-[10px] uppercase tracking-wider text-[#68746B]">
                  {isHi ? "लागू तिथि" : "Effective Date"}
                </dt>
                <dd className="mt-0.5 font-mono text-[11.5px] tabular-nums text-[#29352E]">
                  {source.effectiveDate}
                </dd>
              </div>
              {source.publicationDate && (
                <div>
                  <dt className="text-[10px] uppercase tracking-wider text-[#68746B]">
                    {isHi ? "प्रकाशन तिथि" : "Published"}
                  </dt>
                  <dd className="mt-0.5 font-mono text-[11.5px] tabular-nums text-[#68746B]">
                    {source.publicationDate}
                  </dd>
                </div>
              )}
              {source.lastVerifiedDate && (
                <div>
                  <dt className="text-[10px] uppercase tracking-wider text-[#68746B]">
                    {isHi ? "अंतिम सत्यापन" : "Last Verified"}
                  </dt>
                  <dd className="mt-0.5 font-mono text-[11.5px] tabular-nums text-[#68746B]">
                    {source.lastVerifiedDate}
                  </dd>
                </div>
              )}
              {source.supersededDate && (
                <div className="col-span-2">
                  <dt className="text-[10px] uppercase tracking-wider text-[#B54D44]">
                    {isHi ? "समाप्त तिथि" : "Superseded Date"}
                  </dt>
                  <dd className="mt-0.5 font-mono text-[11.5px] text-[#B54D44]">
                    {source.supersededDate}
                    {source.supersededBy ? ` (replaced by ${source.supersededBy})` : ""}
                  </dd>
                </div>
              )}
            </div>
          </dl>

          <div>
            <p className="text-[10.5px] font-medium uppercase tracking-wider text-[#68746B]">
              {isHi ? "सारांश अंश" : "Summary Excerpt"}
            </p>
            <blockquote className="mt-2 rounded-r-[10px] border-l-2 border-[#214B3B] bg-[#DCE5D9]/35 py-3 pl-4 pr-3 font-serif text-[14px] leading-relaxed text-[#29352E]">
              {source.excerpt}
            </blockquote>
          </div>

          {source.legacyNote && (
            <div className="rounded-[12px] border border-[#E8E4D9] bg-[#F6F3EB]/70 p-3.5 text-[12.5px] text-[#68746B]">
              <p className="font-semibold text-[#29352E]">
                {isHi ? "संस्करण परिवर्तन नोट" : "Version Change Note"}
              </p>
              <p className="mt-1 leading-relaxed">{source.legacyNote}</p>
            </div>
          )}

          {/^https?:\/\//i.test(source.url.trim()) ? (
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-[#E8E4D9] bg-[#F6F3EB] px-3.5 text-[12.5px] font-medium text-[#214B3B] transition hover:bg-[#DCE5D9]/70"
            >
              {isHi ? "आधिकारिक सरकारी पोर्टल खोलें" : "Visit official government portal"}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          ) : (
            <p className="text-[12px] text-[#68746B]">
              External link unavailable (invalid URL protocol).
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
