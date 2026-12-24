import { JourneyPackSchema, type JourneyPack } from "@/types/pack";
import { FSSAI_2026_PACK } from "./fssai-2026.04";
import { UDYAM_REFERENCE_PACK } from "./udyam-stub";

export const BUILTIN_PACKS: JourneyPack[] = [FSSAI_2026_PACK, UDYAM_REFERENCE_PACK];

export function getPackById(id: string): JourneyPack {
  return BUILTIN_PACKS.find((p) => p.id === id) ?? FSSAI_2026_PACK;
}

export function validateCustomPack(raw: unknown): { ok: true; pack: JourneyPack } | { ok: false; error: string } {
  const parsed = JourneyPackSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: `Invalid JourneyPack schema at ${issue.path.join(".")}: ${issue.message}` };
  }
  return { ok: true, pack: parsed.data as JourneyPack };
}
