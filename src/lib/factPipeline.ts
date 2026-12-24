import { FACT_CONFIDENCE_THRESHOLD } from "@/lib/config";
import { formatFactValue, makeId } from "@/lib/utils";
import type {
  AuditEvent,
  FactConflict,
  FactEntry,
  FactFieldDef,
  FactProvenance,
  FactValue,
  JourneyPack,
  ProfileUpdateSummary,
  VerificationStatus,
} from "@/types/pack";

export interface IncomingFactCandidate {
  fieldId: string;
  value: FactValue;
  confidence: number;
  evidenceQuote?: string;
  ambiguous?: boolean;
  ambiguityReason?: string;
  isCorrection?: boolean;
}

/**
 * Precedence rank (higher wins, never silently overwritten by lower rank):
 * 6: Explicitly confirmed user correction
 * 5: Explicitly confirmed conversational fact
 * 4: High-confidence document-derived fact (subject to conflict checks)
 * 3: High-confidence conversational extraction
 * 2: Low-confidence or ambiguous extraction (needs clarification)
 * 1: Unknown / unverified
 */
export function getFactPrecedenceRank(params: {
  provenance: FactProvenance;
  verificationStatus?: VerificationStatus;
  confidence: number;
  isCorrection?: boolean;
  ambiguous?: boolean;
}): number {
  const { provenance, verificationStatus, confidence, isCorrection, ambiguous } = params;
  if (provenance === "manual_edit" || (isCorrection && verificationStatus === "USER_CONFIRMED")) {
    return 6;
  }
  if (verificationStatus === "USER_CONFIRMED") return 5;
  if (verificationStatus === "DOCUMENT_SUPPORTED" || (provenance === "document_upload" && confidence >= FACT_CONFIDENCE_THRESHOLD && !ambiguous)) {
    return 4;
  }
  if (
    !ambiguous &&
    confidence >= FACT_CONFIDENCE_THRESHOLD &&
    (provenance === "voice_turn" || provenance === "text_turn" || provenance === "scenario_step" || provenance === "profile_seed")
  ) {
    return 3;
  }
  if (ambiguous || confidence < FACT_CONFIDENCE_THRESHOLD || verificationStatus === "NEEDS_CLARIFICATION") {
    return 2;
  }
  return 1;
}

/**
 * Validates and coerces an incoming value against the JourneyPack field definition.
 * Returns undefined if empty/null/invalid (empty extractions never overwrite existing values).
 */
export function validateFactValue(
  def: FactFieldDef,
  raw: FactValue
): { ok: true; value: FactValue } | { ok: false; reason: string } {
  if (raw === null || raw === undefined || raw === "") {
    return { ok: false, reason: "empty" };
  }
  if (def.type === "boolean") {
    if (typeof raw === "boolean") return { ok: true, value: raw };
    const s = String(raw).trim().toLowerCase();
    if (s === "true" || s === "yes" || s === "1") return { ok: true, value: true };
    if (s === "false" || s === "no" || s === "0") return { ok: true, value: false };
    return { ok: false, reason: `invalid boolean "${String(raw)}"` };
  }
  if (def.type === "number") {
    const n = typeof raw === "number" ? raw : Number(String(raw).replace(/[₹,\s]/g, ""));
    if (!Number.isFinite(n) || n < 0) {
      return { ok: false, reason: `invalid non-negative number "${String(raw)}"` };
    }
    return { ok: true, value: n };
  }
  if (def.type === "enum") {
    const s = String(raw).trim();
    if (def.options) {
      const matched = def.options.find(
        (o) => o.value.toLowerCase() === s.toLowerCase() || o.label.toLowerCase() === s.toLowerCase()
      );
      if (!matched) {
        return { ok: false, reason: `value "${s}" not in allowed enum options` };
      }
      return { ok: true, value: matched.value };
    }
    return { ok: true, value: s };
  }
  if (def.type === "string_array") {
    if (Array.isArray(raw)) {
      const cleaned = raw.map((x) => String(x).trim()).filter(Boolean);
      return cleaned.length ? { ok: true, value: cleaned } : { ok: false, reason: "empty array" };
    }
    const cleaned = String(raw).split(",").map((x) => x.trim()).filter(Boolean);
    return cleaned.length ? { ok: true, value: cleaned } : { ok: false, reason: "empty array" };
  }
  const s = String(raw).trim();
  return s ? { ok: true, value: s } : { ok: false, reason: "empty string" };
}

export interface MergePipelineResult {
  nextFacts: Record<string, FactEntry>;
  newEvents: AuditEvent[];
  newConflicts: FactConflict[];
  conflictDescriptions: string[];
  updateSummary: ProfileUpdateSummary;
  ruleRelevantChanged: boolean;
}

/**
 * Pure 10-step structured fact-merge pipeline.
 * Only processes changed or newly extracted facts; preserves unrelated fields untouched.
 */
export function mergeFactsIntoProfile(params: {
  pack: JourneyPack;
  existingFacts: Record<string, FactEntry>;
  candidates: IncomingFactCandidate[];
  provenance: FactProvenance;
  sourceRef: string;
  now?: string;
}): MergePipelineResult {
  const { pack, existingFacts, candidates, provenance, sourceRef } = params;
  const now = params.now ?? new Date().toISOString();

  const nextFacts: Record<string, FactEntry> = { ...existingFacts };
  const newEvents: AuditEvent[] = [];
  const newConflicts: FactConflict[] = [];
  const conflictDescriptions: string[] = [];
  const added: ProfileUpdateSummary["added"] = [];
  const updated: ProfileUpdateSummary["updated"] = [];
  let needsClarificationCount = 0;
  let ruleRelevantChanged = false;

  const fieldMap = new Map(pack.factFields.map((f) => [f.id, f]));

  for (const candidate of candidates) {
    const def = fieldMap.get(candidate.fieldId);
    if (!def) continue;

    // Step 4: Strict data-type validation; empty/null never overwrites
    const validated = validateFactValue(def, candidate.value);
    if (!validated.ok) continue;
    const val = validated.value;

    const existing = nextFacts[candidate.fieldId];
    const isManual = provenance === "manual_edit";
    const isExplicitCorrection = Boolean(isManual || candidate.isCorrection);
    const isLowConf = !isManual && candidate.confidence < FACT_CONFIDENCE_THRESHOLD;
    const needsClarification = Boolean(candidate.ambiguous || isLowConf);

    const incomingStatus: VerificationStatus = isManual
      ? "USER_CONFIRMED"
      : needsClarification
      ? "NEEDS_CLARIFICATION"
      : provenance === "document_upload"
      ? "DOCUMENT_SUPPORTED"
      : candidate.isCorrection
      ? "USER_CONFIRMED"
      : "EXTRACTED";

    const incomingRank = getFactPrecedenceRank({
      provenance,
      verificationStatus: incomingStatus,
      confidence: candidate.confidence,
      isCorrection: candidate.isCorrection,
      ambiguous: candidate.ambiguous,
    });

    const existingRank = existing
      ? getFactPrecedenceRank({
          provenance: existing.provenance,
          verificationStatus: existing.verificationStatus,
          confidence: existing.confidence,
          ambiguous: existing.ambiguous,
        })
      : 0;

    // No-op if exact same value & not upgrading verification status
    if (
      existing &&
      JSON.stringify(existing.value) === JSON.stringify(val) &&
      !isManual &&
      incomingRank <= existingRank &&
      existing.needsConfirmation === isLowConf &&
      existing.ambiguous === Boolean(candidate.ambiguous)
    ) {
      continue;
    }

    const valuesDiffer =
      existing !== undefined && JSON.stringify(existing.value) !== JSON.stringify(val);

    // Cross-source conflict check (ALL 4 required combinations):
    // 1. Document vs Document (different uploaded file names!)
    // 2. Document vs Conversation
    // 3. Document vs Manually Confirmed Profile
    // 4. New extraction vs Existing Confirmed Fact
    const isDocVsDocConflict =
      valuesDiffer &&
      !isManual &&
      existing.provenance === "document_upload" &&
      provenance === "document_upload" &&
      (existing.sourceRef ?? "") !== sourceRef;

    const isDocVsSpeechConflict =
      valuesDiffer &&
      !isExplicitCorrection &&
      provenance !== "scenario_step" &&
      ((existing.provenance === "document_upload" && provenance !== "document_upload") ||
        (provenance === "document_upload" && existing.provenance !== "document_upload"));

    const blockedByHigherPriority =
      valuesDiffer &&
      !isManual &&
      !candidate.isCorrection &&
      existingRank >= 5 &&
      incomingRank < existingRank;

    const isDocVsConfirmedConflict =
      valuesDiffer &&
      !isManual &&
      provenance === "document_upload" &&
      existing.verificationStatus === "USER_CONFIRMED";

    if (isDocVsDocConflict || isDocVsSpeechConflict || isDocVsConfirmedConflict || blockedByHigherPriority) {
      const conflictKind = isDocVsDocConflict
        ? "Document-to-document conflict"
        : isDocVsConfirmedConflict
        ? "Document vs confirmed profile conflict"
        : isDocVsSpeechConflict
        ? "Document vs conversation conflict"
        : "Lower-priority value blocked";

      const note = `${conflictKind} on ${def.label}: existing "${formatFactValue(
        existing.value,
        def.unit
      )}" (${existing.sourceRef ?? existing.provenance}) vs incoming "${formatFactValue(
        val,
        def.unit
      )}" (${sourceRef}).`;

      newConflicts.push({
        id: makeId("conf"),
        fieldId: def.id,
        existingValue: existing.value,
        existingProvenance: existing.provenance,
        existingSourceRef: existing.sourceRef,
        existingQuote: existing.evidenceQuote,
        existingConfidence: existing.confidence,
        existingTimestamp: existing.updatedAt ?? existing.timestamp,
        existingVerificationStatus: existing.verificationStatus,
        incomingValue: val,
        incomingProvenance: provenance,
        incomingSourceRef: sourceRef,
        incomingQuote: candidate.evidenceQuote,
        incomingConfidence: candidate.confidence,
        incomingVerificationStatus: incomingStatus,
        resolution: "pending",
        resolved: false,
        timestamp: now,
        note,
      });
      conflictDescriptions.push(note);
      // Mark conflict metadata on existing entry while PRESERVING its value!
      nextFacts[def.id] = {
        ...existing,
        verificationStatus: "CONFLICTED",
        updatedAt: now,
      };
      newEvents.push({
        id: makeId("aud"),
        timestamp: now,
        kind: "conflict_detected",
        summary: `${conflictKind} on ${def.label}`,
        before: formatFactValue(existing.value, def.unit),
        after: formatFactValue(val, def.unit),
      });
      continue;
    }

    if (needsClarification) needsClarificationCount += 1;

    const prevValue = existing?.value;
    nextFacts[def.id] = {
      fieldId: def.id,
      value: val,
      dataType: def.type,
      provenance,
      sourceRef,
      confidence: isManual ? 1 : candidate.confidence,
      evidenceQuote: candidate.evidenceQuote ?? existing?.evidenceQuote,
      verificationStatus: incomingStatus,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      previousValue: valuesDiffer ? prevValue : existing?.previousValue,
      timestamp: now,
      ambiguous: Boolean(candidate.ambiguous),
      ambiguityReason:
        candidate.ambiguityReason ??
        (isLowConf
          ? `Confidence ${Math.round(candidate.confidence * 100)}% is below ${Math.round(
              FACT_CONFIDENCE_THRESHOLD * 100
            )}% — please confirm.`
          : undefined),
      needsConfirmation: isLowConf,
      confirmed: isManual,
    };

    if (def.affectsPathway || def.category === "premises" || def.category === "compliance" || def.id === "entity_type") {
      ruleRelevantChanged = true;
    }

    if (!existing) {
      added.push({
        fieldId: def.id,
        label: def.label,
        value: formatFactValue(val, def.unit),
      });
      newEvents.push({
        id: makeId("aud"),
        timestamp: now,
        kind: "fact_set",
        summary: `${def.label} added (${incomingStatus.toLowerCase().replace(/_/g, " ")})`,
        after: formatFactValue(val, def.unit),
      });
    } else if (valuesDiffer) {
      updated.push({
        fieldId: def.id,
        label: def.label,
        before: formatFactValue(prevValue, def.unit),
        after: formatFactValue(val, def.unit),
      });
      newEvents.push({
        id: makeId("aud"),
        timestamp: now,
        kind: "fact_changed",
        summary: `${def.label} ${candidate.isCorrection ? "corrected" : "updated"}`,
        before: formatFactValue(prevValue, def.unit),
        after: formatFactValue(val, def.unit),
      });
    } else if (isManual) {
      newEvents.push({
        id: makeId("aud"),
        timestamp: now,
        kind: "fact_changed",
        summary: `${def.label} confirmed by user`,
        after: formatFactValue(val, def.unit),
      });
    }

    if (needsClarification) {
      newEvents.push({
        id: makeId("aud"),
        timestamp: now,
        kind: "ambiguity_flagged",
        summary: `Clarification needed on ${def.label}`,
      });
    }
  }

  return {
    nextFacts,
    newEvents,
    newConflicts,
    conflictDescriptions,
    ruleRelevantChanged,
    updateSummary: {
      timestamp: now,
      added,
      updated,
      conflictsCount: newConflicts.length,
      needsClarificationCount,
      recalculatedRules: ruleRelevantChanged,
    },
  };
}

/**
 * Intelligent next-question generator:
 * 1. Mandatory eligibility info (KoB, annual turnover, import/export, multi-state, interstate e-commerce)
 * 2. Licence classification triggers (daily capacity for mfg, central govt premises, herbal claims)
 * 3. Conditional regulatory requirements (Landlord NOC only if rented, water report only if mfg/cloud, borewell)
 * 4. Document prerequisites (entity type, premises ownership, FSMS plan)
 * 5. Remaining supplementary info (owner name, business name, city, state, categories, optional legal entity)
 * Never re-asks a field already answered/confirmed in the profile!
 */
export function computeSmartNextQuestion(
  pack: JourneyPack,
  facts: Record<string, FactEntry>
): FactFieldDef | null {
  const isAnswered = (id: string) => {
    const f = facts[id];
    return f !== undefined && f.value !== null && f.value !== "" && !f.needsConfirmation && !f.ambiguous;
  };

  const fieldsById = new Map(pack.factFields.map((f) => [f.id, f]));
  const pick = (ids: string[]) => {
    for (const id of ids) {
      const def = fieldsById.get(id);
      if (def && !isAnswered(id)) return def;
    }
    return null;
  };

  // Tier 1: Mandatory eligibility
  const t1 = pick([
    "kind_of_business",
    "annual_turnover_inr",
    "import_export",
    "multi_state_ops",
    "interstate_ecommerce",
    "investment_inr",
  ]);
  if (t1) return t1;

  // Tier 2: Classification edge triggers
  const kob = facts.kind_of_business?.value;
  const tier2Ids = [
    ...(kob === "manufacturer" ? ["daily_capacity_kg"] : []),
    "central_govt_premises",
    "has_proprietary_or_herbal_claims",
  ];
  const t2 = pick(tier2Ids);
  if (t2) return t2;

  // Tier 3: Conditional regulatory requirements
  const rented = facts.premises_ownership?.value === "rented";
  const needsWater = kob === "manufacturer" || kob === "restaurant_cloud";
  const tier3Ids = [
    ...(rented ? ["has_premises_noc"] : []),
    ...(needsWater ? ["has_water_test_report", "uses_groundwater"] : []),
  ];
  const t3 = pick(tier3Ids);
  if (t3) return t3;

  // Tier 4: Document prerequisites
  const t4 = pick(["premises_ownership", "entity_type", "has_food_safety_plan", "has_aadhaar"]);
  if (t4) return t4;

  // Tier 5: Supplementary profile fields (skip optional legal_entity_name unless needed)
  return pick(["business_name", "owner_name", "city_name", "state_name", "food_categories"]);
}
