"use client";

import { useRef } from "react";
import {
  AlertCircle,
  BarChart2,
  ClipboardList,
  FileText,
  FolderCheck,
  History,
  MessageSquare,
  Scale,
  Upload,
} from "lucide-react";
import type { JourneyPack } from "@/types/pack";
import { cn } from "@/lib/utils";

export type NavSection =
  | "intake"
  | "matrix"
  | "documents"
  | "draft"
  | "audit"
  | "escalations";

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
    auditCount: number;
    conflicts: number;
    escalations: number;
  };
  geminiConfigured: boolean;
  onOpenEval: () => void;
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
}: AppSidebarProps) {
  const packInputRef = useRef<HTMLInputElement>(null);

  const navItems: {
    id: NavSection;
    label: string;
    icon: typeof MessageSquare;
    meta?: string;
    tone?: "danger" | "neutral";
  }[] = [
    { id: "intake", label: "Help Desk", icon: MessageSquare },
    {
      id: "matrix",
      label: "Rules & Requirements",
      icon: ClipboardList,
      meta: String(counts.activeRules),
    },
    {
      id: "documents",
      label: "Documents",
      icon: FolderCheck,
      meta: `${counts.docsUploaded}/${counts.docsRequired}`,
    },
    { id: "draft", label: "Practice Form", icon: FileText },
    {
      id: "audit",
      label: "Business Details",
      icon: History,
      meta: counts.conflicts > 0 ? `${counts.conflicts}!` : String(counts.auditCount),
      tone: counts.conflicts > 0 ? "danger" : "neutral",
    },
    {
      id: "escalations",
      label: "Needs Official Help",
      icon: AlertCircle,
      meta: counts.escalations > 0 ? String(counts.escalations) : undefined,
      tone: counts.escalations > 0 ? "danger" : "neutral",
    },
  ];

  return (
    <aside className="no-print hidden w-[240px] shrink-0 flex-col border-r border-[#DCE2E0] bg-[#F6F7F4] lg:flex">
      {/* Brand */}
      <div className="flex h-[56px] items-center gap-2.5 border-b border-[#E3E7E4] px-4">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#0F3D3E] text-[#F2F7F6] shadow-[0_1px_2px_rgba(15,61,62,0.18)]">
          <Scale className="h-3.5 w-3.5" />
        </div>
        <div className="leading-none">
          <p className="font-serif text-[15px] font-semibold tracking-tight text-[#0F3D3E]">
            NiyamVani
          </p>
          <p className="mt-0.5 text-[10px] tracking-wide text-[#687378]">
            Business License Guide
          </p>
        </div>
      </div>

      {/* Service Guide Switcher */}
      <div className="border-b border-[#E6EAE7] px-3 py-3">
        <p className="px-1.5 text-[10px] font-medium uppercase tracking-wider text-[#7A8589]">
          Service Guide
        </p>
        <div className="mt-1.5">
          <select
            value={activePack.id}
            onChange={(e) => onSelectPack(e.target.value)}
            className="w-full rounded-md border border-[#D8DFDC] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#11181C] transition hover:border-[#9EB0AC] focus:border-[#0F3D3E] focus:outline-none"
            aria-label="Select service guide"
          >
            {packs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.id === "fssai-fbo-2026"
                  ? "Food Business (FSSAI)"
                  : p.id === "udyam-msme-ref"
                  ? "MSME Udyam Check"
                  : p.title.slice(0, 26)}
              </option>
            ))}
          </select>
          <p className="mt-1.5 px-1 text-[10px] text-[#687378]">
            Updated {activePack.effectiveDate}
          </p>
        </div>
      </div>

      {/* Primary Nav */}
      <nav className="flex-1 space-y-0.5 px-2.5 py-3">
        <p className="px-2 pb-1 text-[10px] font-medium uppercase tracking-wider text-[#7A8589]">
          Your Application
        </p>
        {navItems.map((item) => {
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              className={cn(
                "flex w-full items-center justify-between rounded-md border px-2.5 py-1.5 text-[12.5px] font-medium transition",
                active
                  ? "border-[#D7E2DF] bg-white text-[#0F3D3E] shadow-[0_1px_2px_rgba(15,61,62,0.05)]"
                  : "border-transparent text-[#4B585B] hover:bg-white/60 hover:text-[#11181C]"
              )}
            >
              <span className="flex items-center gap-2">
                <item.icon
                  className={cn(
                    "h-3.5 w-3.5",
                    active ? "text-[#0F3D3E]" : "text-[#7A8589]"
                  )}
                />
                {item.label}
              </span>
              {item.meta && (
                <span
                  className={cn(
                    "rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums",
                    item.tone === "danger"
                      ? "bg-[#FEF2F2] font-semibold text-[#991B1B]"
                      : active
                      ? "bg-[#EAF4F2] text-[#0F3D3E]"
                      : "text-[#687378]"
                  )}
                >
                  {item.meta}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom utilities */}
      <div className="space-y-1 border-t border-[#E3E7E4] p-2.5">
        <button
          type="button"
          onClick={onOpenEval}
          className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-[12px] font-medium text-[#4B585B] transition hover:bg-white/70 hover:text-[#11181C]"
        >
          <BarChart2 className="h-3.5 w-3.5 text-[#7A8589]" />
          Accuracy & Reports
        </button>

        <input
          ref={packInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onUploadCustomPack(f);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => packInputRef.current?.click()}
          className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-[12px] font-medium text-[#4B585B] transition hover:bg-white/70 hover:text-[#11181C]"
        >
          <Upload className="h-3.5 w-3.5 text-[#7A8589]" />
          Load Another Guide
        </button>

        <div className="mt-1 flex items-center justify-between rounded-md border border-[#E3E7E4] bg-white/80 px-2.5 py-2 text-[11px]">
          <span className="flex items-center gap-1.5 text-[#3F4E50]">
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                geminiConfigured ? "bg-[#0F766E]" : "bg-[#B45309]"
              )}
            />
            {geminiConfigured ? "Voice & Docs Ready" : "Basic Offline Mode"}
          </span>
        </div>
      </div>
    </aside>
  );
}
