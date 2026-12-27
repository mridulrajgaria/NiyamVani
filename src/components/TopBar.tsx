"use client";

import { Download, Menu, RotateCcw, Volume2, VolumeX } from "lucide-react";
import type { NavSection } from "./AppSidebar";
import { cn } from "@/lib/utils";

const SECTION_TITLES: Record<NavSection, { en: string; hi: string }> = {
  overview: { en: "Overview", hi: "अवलोकन" },
  business: { en: "Business Details", hi: "व्यवसाय विवरण" },
  requirements: { en: "Requirements", hi: "आवश्यकताएँ" },
  documents: { en: "Your Papers", hi: "आपके कागज़" },
  application: { en: "Application Preview", hi: "आवेदन पूर्वावलोकन" },
  help: { en: "Help Desk", hi: "सहायता डेस्क" },
};

interface TopBarProps {
  businessName: string;
  activeSection: NavSection;
  pathwayLabel: string | null;
  readinessScore: number;
  hasAlert?: boolean;
  lang: "hinglish" | "english";
  onChangeLang: (lang: "hinglish" | "english") => void;
  ttsEnabled: boolean;
  onToggleTts: () => void;
  onExportPack: () => void;
  onReset: () => void;
  onOpenMobileNav: () => void;
  onOpenSummary: () => void;
}

export function TopBar({
  businessName,
  activeSection,
  pathwayLabel,
  readinessScore,
  hasAlert = false,
  lang,
  onChangeLang,
  ttsEnabled,
  onToggleTts,
  onExportPack,
  onReset,
  onOpenMobileNav,
  onOpenSummary,
}: TopBarProps) {
  return (
    <header className="no-print flex h-[58px] shrink-0 items-center justify-between gap-2 border-b border-[#E2DDD0] bg-[#FFFFFF] px-3 sm:px-6 lg:px-8">
      {/* Left: Mobile Menu + Active Section + Persistent Context */}
      <div className="flex min-w-0 flex-1 items-center gap-2.5 text-[13px]">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-[#CFC9BA] bg-[#FFFEFA] text-[#29352E] hover:bg-[#F6F3EB] lg:hidden"
        >
          <Menu strokeWidth={1.7} className="h-4 w-4" />
        </button>

        <img
          src="/brand/niyamvani-logo-custom.png"
          alt="NiyamVani"
          className="hidden h-[26px] w-auto shrink-0 object-contain mix-blend-multiply sm:block lg:hidden"
        />

        <div className="flex min-w-0 items-baseline gap-2">
          <span className="shrink-0 font-medium text-[#29352E]">
            {lang === "english"
              ? SECTION_TITLES[activeSection].en
              : SECTION_TITLES[activeSection].hi}
          </span>
          <span className="hidden truncate text-[12px] text-[#76817A] xl:inline">
            · {businessName}
          </span>
        </div>

        {/* Calm clickable pathway status (opens summary drawer) */}
        <button
          type="button"
          onClick={onOpenSummary}
          title="View licence summary"
          className="relative ml-1 hidden shrink-0 items-center gap-1.5 border-l border-[#E4DFD3] pl-3 text-[12px] text-[#5C6860] transition hover:text-[#214B3B] lg:inline-flex"
        >
          <span className="font-medium text-[#214B3B]">
            {pathwayLabel ?? (lang === "english" ? "A few details left" : "कुछ विवरण बाकी")}
          </span>
          {pathwayLabel && (
            <>
              <span className="text-[#CFC9BA]">·</span>
              <span className="tabular-nums">
                {lang === "english"
                  ? `${readinessScore}% ready`
                  : `${readinessScore}% तैयार`}
              </span>
            </>
          )}
          {hasAlert && (
            <span
              className="ml-0.5 h-1.5 w-1.5 rounded-full bg-[#B54D44]"
              aria-hidden="true"
            />
          )}
        </button>
      </div>

      {/* Right actions (restrained, monochromatic) */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
        {/* Language underline toggle */}
        <div className="hidden items-center gap-3 pr-1 text-[12px] md:flex">
          {(["hinglish", "english"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => onChangeLang(option)}
              className={cn(
                "pb-0.5 transition",
                lang === option
                  ? "border-b border-[#214B3B] font-semibold text-[#214B3B]"
                  : "text-[#76817A] hover:text-[#29352E]"
              )}
            >
              {option === "hinglish" ? "हिंदी" : "English"}
            </button>
          ))}
        </div>

        {/* Mobile/tablet summary link */}
        <button
          type="button"
          onClick={onOpenSummary}
          aria-label="Open licence summary"
          className="relative flex h-8 shrink-0 items-center gap-1.5 rounded-[6px] border border-[#CFC9BA] bg-[#FFFEFA] px-2.5 text-[12px] font-medium text-[#29352E] hover:bg-[#F6F3EB] lg:hidden"
        >
          <span className="tabular-nums">{readinessScore}%</span>
          <span className="hidden sm:inline">{lang === "english" ? "summary" : "सारांश"}</span>
          {hasAlert && (
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#B54D44]"
              aria-hidden="true"
            />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleTts}
          aria-label={
            lang === "english"
              ? ttsEnabled
                ? "Turn off spoken replies"
                : "Read replies aloud"
              : ttsEnabled
              ? "बोलकर उत्तर बंद करें"
              : "उत्तर बोलकर सुनाएँ"
          }
          title={
            lang === "english"
              ? ttsEnabled
                ? "Read replies aloud (ON)"
                : "Read replies aloud (OFF)"
              : ttsEnabled
              ? "बोलकर उत्तर (चालू)"
              : "बोलकर उत्तर (बंद)"
          }
          className={cn(
            "hidden h-8 w-8 shrink-0 items-center justify-center rounded-[6px] transition sm:flex",
            ttsEnabled
              ? "bg-[#DCE5D9] text-[#214B3B]"
              : "text-[#76817A] hover:bg-[#E4DFD3]/50 hover:text-[#29352E]"
          )}
        >
          {ttsEnabled ? (
            <Volume2 strokeWidth={1.6} className="h-4 w-4" />
          ) : (
            <VolumeX strokeWidth={1.6} className="h-4 w-4" />
          )}
        </button>

        <button
          type="button"
          onClick={onReset}
          aria-label={lang === "english" ? "Start over" : "फिर से शुरू करें"}
          title={lang === "english" ? "Start over" : "फिर से शुरू करें"}
          className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-[6px] text-[#76817A] transition hover:bg-[#E4DFD3]/50 hover:text-[#29352E] sm:flex"
        >
          <RotateCcw strokeWidth={1.6} className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onExportPack}
          aria-label={lang === "english" ? "Export summary" : "सारांश डाउनलोड करें"}
          title={lang === "english" ? "Export summary" : "सारांश डाउनलोड करें"}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[6px] border border-[#214B3B] bg-[#214B3B] px-2.5 text-[12px] font-medium text-[#FFFEFA] transition hover:bg-[#193D31] sm:px-3"
        >
          <Download strokeWidth={1.7} className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{lang === "english" ? "Export" : "निर्यात"}</span>
        </button>
      </div>
    </header>
  );
}
