import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { FactValue } from "@/types/pack";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatInr(amount: number): string {
  if (amount >= 10_000_000) {
    return `₹${(amount / 10_000_000).toFixed(amount % 10_000_000 === 0 ? 0 : 2)} Cr`;
  }
  if (amount >= 100_000) {
    return `₹${(amount / 100_000).toFixed(amount % 100_000 === 0 ? 0 : 1)} Lakh`;
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatFactValue(val: FactValue | undefined, unit?: string): string {
  if (val === undefined || val === null || val === "") return "Not provided";
  if (typeof val === "boolean") return val ? "Yes" : "No";
  if (typeof val === "number") {
    if (unit === "INR") return formatInr(val);
    return unit ? `${val.toLocaleString("en-IN")} ${unit}` : val.toLocaleString("en-IN");
  }
  if (Array.isArray(val)) return val.length ? val.join(", ") : "None";
  return String(val);
}

export const PROVENANCE_HUMAN: Record<string, string> = {
  voice_turn: "From voice",
  text_turn: "From chat",
  document_upload: "From document",
  manual_edit: "Edited by you",
  scenario_step: "Scripted demo",
  profile_seed: "Initial profile",
  system_derived: "Resolved licence pathway",
};

export function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
