"use client";

import { Download, RotateCcw, Volume2, VolumeX } from "lucide-react";
import type { NavSection } from "./AppSidebar";
import { cn } from "@/lib/utils";

const SECTION_TITLES: Record<NavSection, string> = {
  intake: "Help Desk",
  matrix: "Rules & Requirements",
  documents: "Documents",
  draft: "Practice Form",
  audit: "Business Details",
  escalations: "Needs Official Help",
};

interface TopBarProps {
  businessName: string;
  activeSection: NavSection;
  onSelectSection: (s: NavSection) => void;
  pathwayLabel: string | null;
  lang: "hinglish" | "english";
  onChangeLang: (lang: "hinglish" | "english") => void;
  ttsEnabled: boolean;
  onToggleTts: () => void;
  onExportPack: () => void;
  onReset: () => void;
}

export function TopBar({
  businessName,
  activeSection,
  onSelectSection,
  pathwayLabel,
  lang,
  onChangeLang,
  ttsEnabled,
  onToggleTts,
  onExportPack,
  onReset,
}: TopBarProps) {
  return (
    <header className="no-print flex h-[56px] shrink-0 items-center justify-between border-b border-[#E3E7E6] bg-white px-4 lg:px-6">
      {/* Breadcrumb */}
      <div className="flex min-w-0 items-center gap-2 text-[13px]">
        <span className="truncate font-medium text-[#526063]">{businessName}</span>
        <span className="text-[#CBD3D1]">/</span>
        <h1 className="truncate font-serif text-[16px] font-semibold tracking-tight text-[#11181C]">
          {SECTION_TITLES[activeSection]}
        </h1>
        {pathwayLabel && (
          <span className="ml-2 hidden rounded-full border border-[#CBE0DC] bg-[#EAF4F2] px-2.5 py-0.5 text-[11px] font-medium text-[#0F3D3E] xl:inline">
            {pathwayLabel}
          </span>
        )}
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-2">
        <select
          value={activeSection}
          onChange={(e) => onSelectSection(e.target.value as NavSection)}
          className="rounded-md border border-[#DCE2E0] bg-[#F6F7F4] px-2 py-1 text-[12px] font-medium text-[#11181C] lg:hidden"
          aria-label="Section"
        >
          {Object.entries(SECTION_TITLES).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>

        {/* Segmented language toggle */}
        <div className="hidden items-center rounded-md border border-[#E1E6E4] bg-[#F6F7F4] p-0.5 sm:flex">
          <button
            type="button"
            onClick={() => onChangeLang("hinglish")}
            className={cn(
              "rounded px-2 py-1 text-[11px] font-medium transition",
              lang === "hinglish"
                ? "bg-white text-[#0F3D3E] shadow-2xs"
                : "text-[#687378] hover:text-[#11181C]"
            )}
          >
            Hinglish
          </button>
          <button
            type="button"
            onClick={() => onChangeLang("english")}
            className={cn(
              "rounded px-2 py-1 text-[11px] font-medium transition",
              lang === "english"
                ? "bg-white text-[#0F3D3E] shadow-2xs"
                : "text-[#687378] hover:text-[#11181C]"
            )}
          >
            English
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleTts}
          className={cn(
            "flex h-8 w-8 items-center justify-center rounded-md border transition",
            ttsEnabled
              ? "border-[#99CDC4] bg-[#EAF4F2] text-[#0F3D3E]"
              : "border-[#E1E6E4] bg-white text-[#687378] hover:bg-[#F6F7F4] hover:text-[#11181C]"
          )}
          title={ttsEnabled ? "Read replies aloud (ON)" : "Read replies aloud (OFF)"}
        >
          {ttsEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
        </button>

        <button
          type="button"
          onClick={onReset}
          className="flex h-8 w-8 items-center justify-center rounded-md border border-[#E1E6E4] bg-white text-[#687378] transition hover:bg-[#F6F7F4] hover:text-[#11181C]"
          title="Start over"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onExportPack}
          className="flex h-8 items-center gap-1.5 rounded-md bg-[#0F3D3E] px-3 text-[12px] font-medium text-white transition hover:bg-[#165253]"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Download Summary</span>
        </button>
      </div>
    </header>
  );
}
