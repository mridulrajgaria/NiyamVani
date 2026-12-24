import type { JourneyPack } from "@/types/pack";

/**
 * Pure client-safe heuristic document type classifier (offline fallback & eval).
 * Always returns confidence < 0.72 so uploads remain pending user confirmation.
 */
export function detectDocTypeLocally(
  fileName: string,
  textContent: string | undefined,
  pack: JourneyPack
): { docTypeId: string; confidence: number } {
  const hay = `${fileName} ${textContent ?? ""}`.toLowerCase();
  const allowed = new Set(pack.documents.map((d) => d.id));
  const check = (id: string, conf: number) =>
    allowed.has(id) ? { docTypeId: id, confidence: conf } : null;

  if (/herbal|laddoo|label|ingredient|formulation|ashwagandha|immunity/.test(hay)) {
    return check("doc_formulation_sheet", 0.68) ?? { docTypeId: "general", confidence: 0.3 };
  }
  if (/water|nabl|potab|bacterio/.test(hay)) {
    return check("doc_water_report", 0.66) ?? { docTypeId: "general", confidence: 0.3 };
  }
  if (/noc|no objection|landlord|society/.test(hay)) {
    return check("doc_landlord_noc", 0.65) ?? { docTypeId: "general", confidence: 0.3 };
  }
  if (/rent|lease|electricity|sale deed|utility/.test(hay)) {
    return check("doc_premises_proof", 0.65) ?? { docTypeId: "general", confidence: 0.3 };
  }
  if (/pan\b|aadhaar|aadhar|voter|passport/.test(hay)) {
    return check("doc_photo_id", 0.65) ?? check("udoc_aadhaar", 0.65) ?? { docTypeId: "general", confidence: 0.3 };
  }
  if (/form\s*ix|nomination|board resolution/.test(hay)) {
    return check("doc_form_ix", 0.66) ?? { docTypeId: "general", confidence: 0.3 };
  }
  if (/fsms|hygiene|recall/.test(hay)) {
    return check("doc_fsms_plan", 0.64) ?? { docTypeId: "general", confidence: 0.3 };
  }
  if (/blueprint|layout|floor\s*plan/.test(hay)) {
    return check("doc_blueprint", 0.64) ?? { docTypeId: "general", confidence: 0.3 };
  }
  if (/machinery|equipment|hp\s*rating/.test(hay)) {
    return check("doc_machinery_list", 0.64) ?? { docTypeId: "general", confidence: 0.3 };
  }
  if (/incorporation|partnership\s*deed|llp\s*agreement|moa|aoa/.test(hay)) {
    return check("doc_constitution", 0.66) ?? { docTypeId: "general", confidence: 0.3 };
  }
  if (/\biec\b|import\s*export\s*code|dgft/.test(hay)) {
    return check("doc_iec", 0.68) ?? { docTypeId: "general", confidence: 0.3 };
  }
  return { docTypeId: "general", confidence: 0.25 };
}
