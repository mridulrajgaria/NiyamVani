"use client";

import { useEffect, useRef } from "react";
import {
  BarChart2,
  Building2,
  ClipboardCheck,
  FileText,
  FolderOpen,
  Home,
  MessageSquareText,
  RotateCcw,
  Upload,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { JourneyPack } from "@/types/pack";
import { cn } from "@/lib/utils";

export type NavSection =
  | "overview"
  | "business"
  | "requirements"
  | "documents"
  | "application"
  | "help";

interface AppSidebarProps {
  packs: JourneyPack[];
  activePack: JourneyPack;
  onSelectPack: (packId: string) => void;
  onUploadCustomPack: (file: File) => void;
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  counts: {
    activeRules: number;
    docsUploaded: number;
    docsRequired: number;
    conflicts: number;
    escalations: number;
  };
  geminiConfigured: boolean;
  onOpenEval: () => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  lang?: "hinglish" | "english";
  onChangeLang?: (lang: "hinglish" | "english") => void;
  ttsEnabled?: boolean;
  onToggleTts?: () => void;
  onReset?: () => void;
}

export function AppSidebar({
  packs,
  activePack,
  onSelectPack,
  onUploadCustomPack,
  activeSection,
  onSelectSection,
  counts,
  geminiConfigured,
  onOpenEval,
  mobileOpen = false,
  onCloseMobile,
  lang = "hinglish",
  onChangeLang,
  ttsEnabled = false,
  onToggleTts,
  onReset,
}: AppSidebarProps) {
  const packInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!mobileOpen || !onCloseMobile) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseMobile();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen, onCloseMobile]);

  const isHi = lang !== "english";
  const navItems: {
    id: NavSection;
    label: string;
    icon: typeof Home;
    meta?: string;
    alert?: boolean;
  }[] = [
    { id: "overview", label: isHi ? "अवलोकन" : "Overview", icon: Home },
    {
      id: "business",
      label: isHi ? "व्यवसाय विवरण" : "Business Details",
      icon: Building2,
      meta: counts.conflicts > 0 ? String(counts.conflicts) : undefined,
      alert: counts.conflicts > 0,
    },
    {
      id: "requirements",
      label: isHi ? "आवश्यकताएँ" : "Requirements",
      icon: ClipboardCheck,
      meta: counts.activeRules > 0 ? String(counts.activeRules) : undefined,
    },
    {
      id: "documents",
      label: isHi ? "आपके कागज़" : "Your Papers",
      icon: FolderOpen,
      meta: counts.docsRequired > 0 ? `${counts.docsUploaded}/${counts.docsRequired}` : undefined,
    },
    { id: "application", label: isHi ? "आवेदन पूर्वावलोकन" : "Application Preview", icon: FileText },
    {
      id: "help",
      label: isHi ? "सहायता डेस्क" : "Help Desk",
      icon: MessageSquareText,
      meta: counts.escalations > 0 ? String(counts.escalations) : undefined,
      alert: counts.escalations > 0,
    },
  ];

  const renderContent = (isDrawer: boolean) => (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-[#FFFFFF]">
      {/* Brand Lockup — Bold Custom NiyamVani Logo */}
      <div className="flex h-[80px] shrink-0 items-center justify-between gap-2 border-b border-[#E2DDD0] bg-[#FFFFFF] px-4">
        <button
          type="button"
          onClick={() => {
            onSelectSection("overview");
            if (isDrawer) onCloseMobile?.();
          }}
          className="flex min-w-0 flex-1 items-center text-left"
          aria-label="NiyamVani — Rules, made clear."
        >
          <img
            src="/brand/niyamvani-logo-custom.png"
            alt="NiyamVani — Rules, made clear."
            className="h-auto max-h-[54px] w-full max-w-[226px] object-contain object-left mix-blend-multiply"
          />
        </button>
        {isDrawer && onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] text-[#5B665F] hover:bg-[#F6F3EB] hover:text-[#29352E]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Primary Task Navigation */}
      <nav
        aria-label={isDrawer ? "Mobile navigation" : "Primary navigation"}
        className="min-h-0 flex-1 overflow-y-auto px-3 py-4"
      >
        <div className="space-y-0.5">
          {navItems.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectSection(item.id);
                  if (isDrawer) onCloseMobile?.();
                }}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group relative flex min-h-[38px] w-full items-center justify-between rounded-[6px] px-3 py-2 text-[13.5px] transition",
                  active
                    ? "bg-[#DCE5D9]/80 font-semibold text-[#214B3B]"
                    : "font-normal text-[#4A564E] hover:bg-[#E4DFD3]/45 hover:text-[#29352E]"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <item.icon
                    strokeWidth={1.6}
                    className={cn(
                      "h-4 w-4 shrink-0",
                      active ? "text-[#214B3B]" : "text-[#76817A] group-hover:text-[#29352E]"
                    )}
                  />
                  <span>{item.label}</span>
                </span>
                {item.meta && (
                  <span
                    className={cn(
                      "text-[11.5px] font-medium tabular-nums",
                      item.alert
                        ? "text-[#B54D44]"
                        : active
                        ? "text-[#214B3B]"
                        : "text-[#76817A]"
                    )}
                  >
                    {item.meta}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Service Guide Switcher (calm, secondary) */}
        <div className="mt-8 border-t border-[#E4DFD3] px-2 pt-5">
          <label
            htmlFor={isDrawer ? "mobile-guide-select" : "desktop-guide-select"}
            className="block px-1 text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#76817A]"
          >
            {isHi ? "गाइड" : "Guide"}
          </label>
          <select
            id={isDrawer ? "mobile-guide-select" : "desktop-guide-select"}
            value={activePack.id}
            onChange={(e) => {
              onSelectPack(e.target.value);
              if (isDrawer) onCloseMobile?.();
            }}
            className="mt-1.5 h-8 w-full rounded-[6px] border border-[#CFC9BA] bg-[#FFFEFA] px-2 text-[12px] font-medium text-[#29352E] focus:border-[#214B3B]"
          >
            {packs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.id === "fssai-fbo-2026"
                  ? isHi
                    ? "खाद्य व्यवसाय (FSSAI)"
                    : "Food Business (FSSAI)"
                  : p.id === "udyam-msme-ref"
                  ? isHi
                    ? "MSME उद्यम जाँच"
                    : "MSME Udyam Check"
                  : p.title.slice(0, 26)}
              </option>
            ))}
          </select>
          <p className="mt-1.5 px-1 text-[11px] text-[#76817A]">
            {isHi ? `लागू: ${activePack.effectiveDate}` : `Effective ${activePack.effectiveDate}`}
          </p>
        </div>

        {/* Mobile-only language toggle */}
        {isDrawer && onChangeLang && (
          <div className="mt-5 border-t border-[#E4DFD3] px-2 pt-4 md:hidden">
            <p className="px-1 text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#76817A]">
              {isHi ? "भाषा" : "Language"}
            </p>
            <div className="mt-2 flex gap-4 px-1 text-[13px]">
              {(["hinglish", "english"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => onChangeLang(option)}
                  className={cn(
                    "pb-0.5 transition",
                    lang === option
                      ? "border-b border-[#214B3B] font-semibold text-[#214B3B]"
                      : "text-[#5C6860]"
                  )}
                >
                  {option === "hinglish" ? "हिंदी" : "English"}
                </button>
              ))}
            </div>
          </div>
        )}
      </nav>

      {/* Quiet Utilities */}
      <div className="shrink-0 space-y-0.5 border-t border-[#E4DFD3] px-3 py-3 text-[12.5px]">
        <button
          type="button"
          onClick={() => {
            onOpenEval();
            if (isDrawer) onCloseMobile?.();
          }}
          className="flex min-h-[34px] w-full items-center gap-2.5 rounded-[6px] px-3 py-1.5 text-[#5C6860] transition hover:bg-[#E4DFD3]/45 hover:text-[#29352E]"
        >
          <BarChart2 strokeWidth={1.6} className="h-3.5 w-3.5 text-[#76817A]" />
          {isHi ? "गुणवत्ता और रिपोर्ट" : "Quality & Reports"}
        </button>

        {!isDrawer && (
          <input
            ref={packInputRef}
            id="custom-guide-upload"
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadCustomPack(f);
              e.target.value = "";
            }}
          />
        )}
        <button
          type="button"
          onClick={() => {
            packInputRef.current?.click();
            if (isDrawer) onCloseMobile?.();
          }}
          className="flex min-h-[34px] w-full items-center gap-2.5 rounded-[6px] px-3 py-1.5 text-[#5C6860] transition hover:bg-[#E4DFD3]/45 hover:text-[#29352E]"
        >
          <Upload strokeWidth={1.6} className="h-3.5 w-3.5 text-[#76817A]" />
          {isHi ? "दूसरी गाइड लोड करें" : "Load another guide"}
        </button>

        {isDrawer && onToggleTts && (
          <button
            type="button"
            onClick={onToggleTts}
            className="flex min-h-[34px] w-full items-center gap-2.5 rounded-[6px] px-3 py-1.5 text-[#5C6860] transition hover:bg-[#E4DFD3]/45 hover:text-[#29352E] sm:hidden"
          >
            {ttsEnabled ? (
              <Volume2 strokeWidth={1.6} className="h-3.5 w-3.5 text-[#214B3B]" />
            ) : (
              <VolumeX strokeWidth={1.6} className="h-3.5 w-3.5 text-[#76817A]" />
            )}
            {ttsEnabled
              ? isHi
                ? "बोलकर उत्तर: चालू"
                : "Spoken replies: ON"
              : isHi
              ? "बोलकर उत्तर: बंद"
              : "Spoken replies: OFF"}
          </button>
        )}

        {isDrawer && onReset && (
          <button
            type="button"
            onClick={() => {
              onReset();
              onCloseMobile?.();
            }}
            className="flex min-h-[34px] w-full items-center gap-2.5 rounded-[6px] px-3 py-1.5 text-[#5C6860] transition hover:bg-[#E4DFD3]/45 hover:text-[#29352E] sm:hidden"
          >
            <RotateCcw strokeWidth={1.6} className="h-3.5 w-3.5 text-[#76817A]" />
            {isHi ? "फिर से शुरू करें" : "Start over"}
          </button>
        )}

        <div className="flex items-center gap-2 px-3 pt-2 text-[11px] text-[#76817A]">
          <span
            className={cn(
              "h-1.5 w-1.5 shrink-0 rounded-full",
              geminiConfigured ? "bg-[#28734D]" : "bg-[#A66B24]"
            )}
          />
          <span className="whitespace-nowrap">
            {geminiConfigured
              ? isHi
                ? "वॉइस और दस्तावेज़ तैयार"
                : "Voice & doc reading ready"
              : isHi
              ? "ऑफ़लाइन मोड"
              : "Offline mode"}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="no-print hidden h-full w-[258px] shrink-0 overflow-hidden border-r border-[#E2DDD0] bg-[#FFFFFF] lg:flex">
        {renderContent(false)}
      </aside>

      {mobileOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-[#29352E]/30 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 flex h-full w-[min(280px,84vw)] border-r border-[#E4DFD3] bg-[#F6F3EB] shadow-xl">
            {renderContent(true)}
          </div>
        </div>
      )}
    </>
  );
}
