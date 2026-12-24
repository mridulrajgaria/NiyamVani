import type {
  AuditEvent,
  Condition,
  DecisionTrace,
  DecisionTracePhase,
  EvaluatedDocument,
  EvaluatedEscalation,
  EvaluatedRequirement,
  FactConflict,
  FactEntry,
  FactFieldDef,
  JourneyPack,
  PathwayDef,
  PathwayDiff,
  PathwayEvaluation,
  RequirementStatus,
  TriBool,
  UploadedDocRecord,
  VerificationStatus,
} from "@/types/pack";
import { computeSmartNextQuestion } from "@/lib/factPipeline";
import { formatFactValue } from "@/lib/utils";

function describeAtomicCondition(
  cond: Exclude<Condition, { op: "all" | "any" | "not" }>,
  entry: FactEntry | undefined,
  result?: TriBool
): string {
  const hasValue = entry !== undefined && entry.value !== null && entry.value !== "";
  const actual = hasValue ? formatFactValue(entry.value) : "unanswered";
  switch (cond.op) {
    case "is_known":
      return hasValue
        ? `${cond.field} is provided (current: ${actual})`
        : `${cond.field} is unanswered`;
    case "is_unknown":
      if (result === false && hasValue) {
        return `${cond.field} is known (${actual}) — "unknown" fallback not triggered`;
      }
      return hasValue
        ? `${cond.field} is provided (current: ${actual})`
        : `${cond.field} is unanswered`;
    case "is_ambiguous":
      return Boolean(entry?.ambiguous)
        ? `${cond.field} is flagged ambiguous (current: ${actual})`
        : `${cond.field} is not ambiguous (current: ${actual})`;
    case "eq":
      return `${cond.field} = ${String(cond.value)} (current: ${actual})`;
    case "neq":
      return `${cond.field} ≠ ${String(cond.value)} (current: ${actual})`;
    case "gt":
      return `${cond.field} > ${String(cond.value)} (current: ${actual})`;
    case "gte":
      return `${cond.field} ≥ ${String(cond.value)} (current: ${actual})`;
    case "lt":
      return `${cond.field} < ${String(cond.value)} (current: ${actual})`;
    case "lte":
      return `${cond.field} ≤ ${String(cond.value)} (current: ${actual})`;
    case "in":
      return `${cond.field} in [${Array.isArray(cond.value) ? cond.value.join(", ") : cond.value}] (current: ${actual})`;
    case "contains":
      return `${cond.field} contains "${String(cond.value)}" (current: ${actual})`;
  }
}

function makeTraceCollector(): TraceCollector {
  return {
    missing: new Set<string>(),
    ambiguous: new Set<string>(),
    fields: new Set<string>(),
    satisfied: [],
    unsatisfied: [],
    unknown: [],
  };
}

function dedupeMutuallyExclusiveUnknowns(
  items: string[],
  facts: Record<string, FactEntry>
): string[] {
  const unique = Array.from(new Set(items));
  const eqFields = new Map<string, string[]>();
  const neqFields = new Map<string, string[]>();
  const fieldRe = /^([a-z0-9_]+)\s*(=|≠)\s*(.+?)\s*\(current:/;
  for (const s of unique) {
    const m = fieldRe.exec(s);
    if (!m) continue;
    const [, field, op, val] = m;
    const map = op === "=" ? eqFields : neqFields;
    const arr = map.get(field) ?? [];
    arr.push(val);
    map.set(field, arr);
  }
  const collapsed = new Set<string>();
  const result: string[] = [];
  for (const s of unique) {
    const m = fieldRe.exec(s);
    if (m) {
      const [, field, , val] = m;
      const eqVals = eqFields.get(field) ?? [];
      const neqVals = neqFields.get(field) ?? [];
      if (eqVals.includes(val) && neqVals.includes(val)) {
        if (!collapsed.has(field)) {
          collapsed.add(field);
          const entry = facts[field];
          const reason =
            entry && (entry.ambiguous || entry.needsConfirmation)
              ? "needs confirmation"
              : "is unanswered";
          result.push(`${field} ${reason}`);
        }
        continue;
      }
    }
    result.push(s);
  }
  return result;
}

function buildPhase(
  phase: DecisionTracePhase["phase"],
  label: string,
  result: TriBool,
  col: TraceCollector,
  facts: Record<string, FactEntry>
): DecisionTracePhase {
  // Only report unknown conditions when the phase itself cannot be decided.
  // Short-circuited or already-decided phases (true / false) must not surface
  // non-determining unknown branches as unresolved.
  const unknownConditions =
    result === "unknown" ? dedupeMutuallyExclusiveUnknowns(col.unknown, facts) : [];
  return {
    phase,
    label,
    result,
    satisfiedConditions: Array.from(new Set(col.satisfied)),
    unsatisfiedConditions: Array.from(new Set(col.unsatisfied)),
    unknownConditions,
  };
}

interface TraceCollector {
  missing: Set<string>;
  ambiguous: Set<string>;
  fields: Set<string>;
  satisfied: string[];
  unsatisfied: string[];
  unknown: string[];
}

function buildSourceVersionList(pack: JourneyPack, sourceIds: string[]): DecisionTrace["sourceVersions"] {
  const byId = new Map(pack.sources.map((s) => [s.id, s]));
  return sourceIds
    .map((id) => byId.get(id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s))
    .map((s) => ({
      id: s.id,
      title: s.title,
      sectionOrClause: s.sectionOrClause,
      versionStatus: s.versionStatus ?? "current",
      verificationStatus: s.verificationStatus ?? "UNVERIFIED",
      effectiveDate: s.effectiveDate,
    }));
}

function buildDecisionTrace(params: {
  pack: JourneyPack;
  ruleId: string;
  facts: Record<string, FactEntry>;
  evaluatedFieldIds: Set<string>;
  phases?: DecisionTracePhase[];
  satisfiedConditions: string[];
  unsatisfiedConditions: string[];
  unknownConditions: string[];
  sourceIds: string[];
  outcome: string;
  reason: string;
}): DecisionTrace {
  const {
    pack,
    ruleId,
    facts,
    evaluatedFieldIds,
    phases,
    satisfiedConditions,
    unsatisfiedConditions,
    unknownConditions,
    sourceIds,
    outcome,
    reason,
  } = params;
  const evaluatedFacts = Array.from(evaluatedFieldIds).map((fieldId) => {
    const entry = facts[fieldId];
    const verificationStatus: VerificationStatus | "SYSTEM_DERIVED" | "MISSING" = !entry
      ? "MISSING"
      : entry.provenance === "system_derived" && !entry.needsConfirmation
      ? "SYSTEM_DERIVED"
      : entry.verificationStatus ?? "EXTRACTED";
    return {
      fieldId,
      value: entry?.value,
      provenance: entry?.provenance,
      verificationStatus,
    };
  });
  return {
    ruleId,
    evaluatedFacts,
    ...(phases ? { phases } : {}),
    satisfiedConditions: Array.from(new Set(satisfiedConditions)),
    unsatisfiedConditions: Array.from(new Set(unsatisfiedConditions)),
    unknownConditions: dedupeMutuallyExclusiveUnknowns(unknownConditions, facts),
    sourceIds,
    sourceVersions: buildSourceVersionList(pack, sourceIds),
    outcome,
    reason,
  };
}

/**
 * PURE DETERMINISTIC TRI-VALUED CONDITION EVALUATOR
 * Zero LLM calls. Missing or ambiguous facts propagate "unknown" rather than guessing false.
 */
export function evaluateCondition(
  cond: Condition,
  facts: Record<string, FactEntry>,
  collector?: { missing: Set<string>; ambiguous: Set<string> } & Partial<TraceCollector>
): TriBool {
  if ("conditions" in cond) {
    let sawUnknown = false;
    if (cond.op === "all") {
      for (const sub of cond.conditions) {
        const r = evaluateCondition(sub, facts, collector);
        if (r === false) return false;
        if (r === "unknown") sawUnknown = true;
      }
      return sawUnknown ? "unknown" : true;
    }
    for (const sub of cond.conditions) {
      const r = evaluateCondition(sub, facts, collector);
      if (r === true) return true;
      if (r === "unknown") sawUnknown = true;
    }
    return sawUnknown ? "unknown" : false;
  }

  if ("condition" in cond) {
    const r = evaluateCondition(cond.condition, facts, collector);
    if (r === "unknown") return "unknown";
    return !r;
  }

  const entry = facts[cond.field];
  collector?.fields?.add(cond.field);

  const record = (res: TriBool) => {
    const label = describeAtomicCondition(cond, entry, res);
    if (res === true) collector?.satisfied?.push(label);
    else if (res === false) collector?.unsatisfied?.push(label);
    else collector?.unknown?.push(label);
    return res;
  };

  if (cond.op === "is_known") {
    return record(entry !== undefined && entry.value !== null && entry.value !== "");
  }
  if (cond.op === "is_unknown") {
    return record(entry === undefined || entry.value === null || entry.value === "");
  }
  if (cond.op === "is_ambiguous") {
    return record(Boolean(entry?.ambiguous));
  }

  if (!entry || entry.value === null || entry.value === "") {
    collector?.missing.add(cond.field);
    return record("unknown");
  }

  const isUncertain = Boolean(entry.ambiguous || entry.needsConfirmation);
  if (isUncertain) {
    collector?.ambiguous.add(cond.field);
  }

  const v = entry.value;
  switch (cond.op) {
    case "eq":
      if (isUncertain) return record("unknown");
      return record(v === cond.value);
    case "neq":
      if (isUncertain) return record("unknown");
      return record(v !== cond.value);
    case "gt":
      if (isUncertain) return record("unknown");
      return record(typeof v === "number" && typeof cond.value === "number" ? v > cond.value : false);
    case "gte":
      if (isUncertain) return record("unknown");
      return record(typeof v === "number" && typeof cond.value === "number" ? v >= cond.value : false);
    case "lt":
      if (isUncertain) return record("unknown");
      return record(typeof v === "number" && typeof cond.value === "number" ? v < cond.value : false);
    case "lte":
      if (isUncertain) return record("unknown");
      return record(typeof v === "number" && typeof cond.value === "number" ? v <= cond.value : false);
    case "in":
      if (isUncertain) return record("unknown");
      return record(Array.isArray(cond.value) ? cond.value.includes(String(v)) : false);
    case "contains":
      if (isUncertain) return record("unknown");
      if (Array.isArray(v)) return record(v.includes(String(cond.value)));
      return record(String(v).toLowerCase().includes(String(cond.value).toLowerCase()));
    default:
      return record("unknown");
  }
}

export function evaluatePack(
  pack: JourneyPack,
  facts: Record<string, FactEntry>,
  uploadedDocs: UploadedDocRecord[] = []
): PathwayEvaluation {
  // 1. Evaluate pathways in descending priority order
  const sortedPathways = [...pack.pathways].sort((a, b) => b.priority - a.priority);
  const pathwayTrace: PathwayEvaluation["pathwayTrace"] = [];
  let determinedPathway: PathwayDef | null = null;
  let hasUnknownHigherPriority = false;

  for (const pw of sortedPathways) {
    const collector: TraceCollector = {
      missing: new Set<string>(),
      ambiguous: new Set<string>(),
      fields: new Set<string>(),
      satisfied: [],
      unsatisfied: [],
      unknown: [],
    };
    const result = evaluateCondition(pw.trigger, facts, collector);
    let reason = "";
    if (result === true) {
      reason = "All trigger conditions deterministically satisfied.";
    } else if (result === false) {
      reason = "Trigger condition ruled out by verified business facts.";
    } else {
      const parts: string[] = [];
      if (collector.missing.size) parts.push(`missing: ${Array.from(collector.missing).join(", ")}`);
      if (collector.ambiguous.size) parts.push(`ambiguous: ${Array.from(collector.ambiguous).join(", ")}`);
      reason = `Unresolved (${parts.join("; ") || "insufficient facts"})`;
    }
    const trace = buildDecisionTrace({
      pack,
      ruleId: pw.id,
      facts,
      evaluatedFieldIds: collector.fields,
      satisfiedConditions: collector.satisfied,
      unsatisfiedConditions: collector.unsatisfied,
      unknownConditions: result === "unknown" ? collector.unknown : [],
      sourceIds: pw.sourceIds,
      outcome: result === true ? "MATCHED" : result === false ? "RULED_OUT" : "UNKNOWN",
      reason,
    });
    pathwayTrace.push({
      pathwayId: pw.id,
      label: pw.label,
      result,
      matchedReason: reason,
      sourceIds: pw.sourceIds,
      trace,
    });
    if (result === true && !determinedPathway) {
      determinedPathway = pw;
    } else if (result === "unknown" && !determinedPathway) {
      hasUnknownHigherPriority = true;
    }
  }

  // Derive read-only pathway fact strictly AFTER Step 1 resolves so requirements &
  // documents can reference the authoritative Form A/Form B pathway with zero circularity.
  // Never mutates caller's `facts` or leaks into exported verifiedBusinessFacts.
  const isProvisionalFormA =
    determinedPathway?.id === "basic_registration" && hasUnknownHigherPriority;
  const evalFacts: Record<string, FactEntry> = determinedPathway
    ? {
        ...facts,
        resolved_pathway: {
          fieldId: "resolved_pathway",
          value: determinedPathway.id,
          provenance: "system_derived",
          confidence: isProvisionalFormA ? 0.5 : 1,
          verificationStatus: isProvisionalFormA ? "NEEDS_CLARIFICATION" : undefined,
          needsConfirmation: isProvisionalFormA,
          timestamp: new Date().toISOString(),
        },
      }
    : facts;

  // 2. Evaluate requirements -> Applicable / Conditional / Inapplicable / Unresolved
  const requirements: EvaluatedRequirement[] = pack.requirements.map((def) => {
    const appCol = makeTraceCollector();
    const scopeCol = makeTraceCollector();
    const compCol = makeTraceCollector();
    const phases: DecisionTracePhase[] = [];

    const appResult = evaluateCondition(def.applicability, evalFacts, appCol);
    phases.push(buildPhase("applicability", "Applicability", appResult, appCol, evalFacts));
    let status: RequirementStatus = "unresolved";

    if (appResult === false) {
      status = "inapplicable";
    } else if (appResult === "unknown") {
      status = "unresolved";
    } else if (def.conditionalTrigger) {
      const condRes = evaluateCondition(def.conditionalTrigger, evalFacts, scopeCol);
      phases.push(buildPhase("conditional_scope", "Licence pathway review", condRes, scopeCol, evalFacts));
      status = condRes === true ? "conditional" : condRes === "unknown" ? "unresolved" : "applicable";
    } else {
      status = "applicable";
    }

    let compliance: EvaluatedRequirement["compliance"] = "not_applicable";
    if (status === "applicable" || status === "conditional") {
      if (def.satisfaction) {
        const satRes = evaluateCondition(def.satisfaction, evalFacts, compCol);
        phases.push(buildPhase("compliance", "Compliance", satRes, compCol, evalFacts));
        compliance = satRes === true ? "met" : satRes === false ? "unmet" : "pending";
      } else {
        compliance = "pending";
      }
    } else if (status === "unresolved") {
      compliance = "pending";
    }

    const evaluatedFieldIds = new Set<string>([
      ...appCol.fields,
      ...scopeCol.fields,
      ...compCol.fields,
    ]);
    const missing = new Set<string>();
    const ambiguous = new Set<string>();
    if (status === "unresolved") {
      if (appResult === "unknown") {
        appCol.missing.forEach((f) => missing.add(f));
        appCol.ambiguous.forEach((f) => ambiguous.add(f));
      } else {
        scopeCol.missing.forEach((f) => missing.add(f));
        scopeCol.ambiguous.forEach((f) => ambiguous.add(f));
      }
    }
    if (compliance === "pending") {
      compCol.missing.forEach((f) => missing.add(f));
      compCol.ambiguous.forEach((f) => ambiguous.add(f));
    }

    const blocker = Boolean(
      def.blockerIfUnmet &&
        (status === "applicable" || status === "conditional") &&
        (compliance === "unmet" || def.category === "classification")
    );

    const traceReason =
      status === "applicable"
        ? "Applicability conditions satisfied by current business facts."
        : status === "conditional"
        ? "Applies conditionally — confirm scope or official interpretation."
        : status === "inapplicable"
        ? "Ruled out by current business facts."
        : `Awaiting facts/clarification (${[
            missing.size ? `missing: ${Array.from(missing).join(", ")}` : "",
            ambiguous.size ? `uncertain: ${Array.from(ambiguous).join(", ")}` : "",
          ]
            .filter(Boolean)
            .join("; ")})`;

    const trace = buildDecisionTrace({
      pack,
      ruleId: def.code,
      facts: evalFacts,
      evaluatedFieldIds,
      phases,
      satisfiedConditions: phases.flatMap((p) => p.satisfiedConditions),
      unsatisfiedConditions: phases.flatMap((p) => p.unsatisfiedConditions),
      unknownConditions: phases.flatMap((p) => p.unknownConditions),
      sourceIds: def.sourceIds,
      outcome: `${status.toUpperCase()} (${compliance.toUpperCase()})`,
      reason: traceReason,
    });

    return {
      def,
      status,
      compliance,
      blocker,
      missingFields: Array.from(missing),
      ambiguousFields: Array.from(ambiguous),
      trace,
    };
  });

  // 3. Evaluate documents (only confirmed mapped/verified records satisfy checklist; never auto-verified on upload!)
  const uploadedByType = new Map<string, UploadedDocRecord>();
  for (const rec of uploadedDocs) {
    if (rec.docTypeId !== "general") {
      const existing = uploadedByType.get(rec.docTypeId);
      if (!existing || rec.verificationStatus === "verified") {
        uploadedByType.set(rec.docTypeId, rec);
      }
    }
  }

  const documents: EvaluatedDocument[] = pack.documents.map((def) => {
    const col = { missing: new Set<string>(), ambiguous: new Set<string>() };
    const appResult = evaluateCondition(def.applicability, evalFacts, col);
    let status: RequirementStatus = "unresolved";
    if (appResult === false) status = "inapplicable";
    else if (appResult === "unknown") status = "unresolved";
    else if (def.conditionalTrigger) {
      const condRes = evaluateCondition(def.conditionalTrigger, evalFacts, col);
      status = condRes === true ? "conditional" : condRes === "unknown" ? "unresolved" : "applicable";
    } else {
      status = "applicable";
    }

    const rec = uploadedByType.get(def.id);
    const verificationStatus: EvaluatedDocument["verificationStatus"] = !rec
      ? "missing"
      : rec.verificationStatus === "verified"
      ? "verified"
      : "uploaded_unverified";

    return {
      def,
      status,
      uploaded: Boolean(rec && rec.verificationStatus !== "needs_confirmation"),
      verificationStatus,
      uploadedFileName: rec?.fileName,
      missingFields: Array.from(col.missing),
    };
  });

  // 4. Evaluate escalation rules
  const escalations: EvaluatedEscalation[] = pack.escalationRules.map((def) => {
    const res = evaluateCondition(def.trigger, facts);
    return {
      def,
      triggered: res === true,
      uncertain: res === "unknown",
    };
  });

  // 5. Identify missing facts (minimal targeted questioning!)
  const missingPathwayFacts = pack.factFields
    .filter((f) => f.affectsPathway && (!facts[f.id] || facts[f.id].value === null || facts[f.id].value === ""))
    .sort((a, b) => b.priority - a.priority);

  const missingDraftFacts = pack.factFields
    .filter((f) => f.requiredForDraft && (!facts[f.id] || facts[f.id].value === null || facts[f.id].value === ""))
    .sort((a, b) => b.priority - a.priority);

  const nextQuestion: FactFieldDef | null = computeSmartNextQuestion(pack, facts);

  const lowConfidenceFacts = Object.values(facts).filter((f) => Boolean(f.needsConfirmation));

  // 6. Determine overall confidence & readiness
  const criticalEscalation = escalations.some((e) => e.triggered && e.def.severity === "critical");
  const blockers = requirements.filter((r) => r.blocker);
  const anyAmbiguousPathwayFact = pack.factFields.some(
    (f) => f.affectsPathway && (facts[f.id]?.ambiguous || facts[f.id]?.needsConfirmation)
  );

  let pathwayConfidence: PathwayEvaluation["pathwayConfidence"] = "needs_info";
  if (criticalEscalation) pathwayConfidence = "escalated";
  else if (determinedPathway && !hasUnknownHigherPriority && !anyAmbiguousPathwayFact) pathwayConfidence = "confirmed";
  else if (determinedPathway) pathwayConfidence = "provisional";
  else pathwayConfidence = "needs_info";

  const applicableDocs = documents.filter((d) => d.status === "applicable" || d.status === "conditional");
  const docsUploaded = applicableDocs.filter((d) => d.uploaded).length;

  const counts = {
    applicable: requirements.filter((r) => r.status === "applicable").length,
    conditional: requirements.filter((r) => r.status === "conditional").length,
    inapplicable: requirements.filter((r) => r.status === "inapplicable").length,
    unresolved: requirements.filter((r) => r.status === "unresolved").length,
    met: requirements.filter((r) => r.compliance === "met").length,
    unmet: requirements.filter((r) => r.compliance === "unmet").length,
    docsRequired: applicableDocs.length,
    docsUploaded,
    escalationsTriggered: escalations.filter((e) => e.triggered).length,
  };

  // Deterministic readiness score (0..100)
  const factCoverage = pack.factFields.filter((f) => f.requiredForDraft).length
    ? (pack.factFields.filter((f) => f.requiredForDraft && facts[f.id]?.value !== null && facts[f.id]?.value !== undefined).length /
        pack.factFields.filter((f) => f.requiredForDraft).length) *
      40
    : 40;
  const pathwayScore = determinedPathway ? (pathwayConfidence === "confirmed" ? 30 : 18) : 0;
  const docScore = applicableDocs.length ? (docsUploaded / applicableDocs.length) * 15 : 15;
  const complianceScore =
    blockers.length === 0 ? 15 : Math.max(0, 15 - blockers.length * 7);
  const readinessScore = Math.round(Math.min(100, factCoverage + pathwayScore + docScore + complianceScore));

  const canDraftMockSubmission = Boolean(determinedPathway) && !criticalEscalation;

  return {
    packId: pack.id,
    packVersion: pack.version,
    determinedPathway,
    pathwayConfidence,
    pathwayTrace,
    requirements,
    documents,
    escalations,
    missingPathwayFacts,
    missingDraftFacts,
    lowConfidenceFacts,
    nextQuestion,
    blockers,
    readinessScore,
    canDraftMockSubmission,
    counts,
    authorityBoundaryNotice: pack.disclaimers[0],
  };
}

/**
 * Computes a human-readable diff between two evaluation states (used to spotlight live pathway flips!).
 */
export function computePathwayDiff(
  pack: JourneyPack,
  prevFacts: Record<string, FactEntry>,
  nextFacts: Record<string, FactEntry>,
  prevEval: PathwayEvaluation,
  nextEval: PathwayEvaluation,
  triggerSummary: string
): PathwayDiff | null {
  const changedFacts: PathwayDiff["changedFacts"] = [];
  for (const field of pack.factFields) {
    const beforeVal = prevFacts[field.id]?.value;
    const afterVal = nextFacts[field.id]?.value;
    if (JSON.stringify(beforeVal) !== JSON.stringify(afterVal) && afterVal !== undefined) {
      changedFacts.push({
        fieldId: field.id,
        label: field.label,
        before: beforeVal === undefined ? "Unknown" : formatFactValue(beforeVal, field.unit),
        after: formatFactValue(afterVal, field.unit),
      });
    }
  }

  const prevAppReqIds = new Set(
    prevEval.requirements.filter((r) => r.status === "applicable" || r.status === "conditional").map((r) => r.def.id)
  );
  const nextAppReqIds = new Set(
    nextEval.requirements.filter((r) => r.status === "applicable" || r.status === "conditional").map((r) => r.def.id)
  );

  const newlyApplicableReqs = nextEval.requirements
    .filter((r) => nextAppReqIds.has(r.def.id) && !prevAppReqIds.has(r.def.id))
    .map((r) => r.def.title);
  const noLongerApplicableReqs = prevEval.requirements
    .filter((r) => prevAppReqIds.has(r.def.id) && !nextAppReqIds.has(r.def.id))
    .map((r) => r.def.title);

  const prevDocIds = new Set(
    prevEval.documents.filter((d) => d.status === "applicable" || d.status === "conditional").map((d) => d.def.id)
  );
  const newlyRequiredDocs = nextEval.documents
    .filter((d) => (d.status === "applicable" || d.status === "conditional") && !prevDocIds.has(d.def.id))
    .map((d) => d.def.name);

  const fromPathwayId = prevEval.determinedPathway?.id ?? null;
  const toPathwayId = nextEval.determinedPathway?.id ?? null;
  const pathwayChanged = fromPathwayId !== toPathwayId;
  if (!pathwayChanged) {
    return null;
  }

  return {
    timestamp: new Date().toISOString(),
    triggerSummary,
    fromPathwayId,
    fromPathwayLabel: prevEval.determinedPathway?.shortLabel ?? "Unresolved",
    toPathwayId,
    toPathwayLabel: nextEval.determinedPathway?.shortLabel ?? "Unresolved",
    changedFacts,
    newlyApplicableReqs,
    noLongerApplicableReqs,
    newlyRequiredDocs,
  };
}

/**
 * Citation Guardrail: strips any sourceId hallucinated by an LLM that is NOT in the approved pack.
 */
export function sanitizeCitations(pack: JourneyPack, sourceIds: string[]): {
  valid: string[];
  stripped: string[];
} {
  // Never allow superseded sources to be cited as current active authority
  const allowed = new Set(
    pack.sources.filter((s) => s.versionStatus !== "superseded").map((s) => s.id)
  );
  const valid: string[] = [];
  const stripped: string[] = [];
  for (const id of sourceIds) {
    if (allowed.has(id)) {
      if (!valid.includes(id)) valid.push(id);
    } else {
      stripped.push(id);
    }
  }
  return { valid, stripped };
}

/**
 * Builds a structured Regulatory-Readiness Decision Pack JSON for download / auditability.
 */
export function buildDecisionPackExport(
  pack: JourneyPack,
  facts: Record<string, FactEntry>,
  evaluation: PathwayEvaluation,
  uploadedDocs: UploadedDocRecord[],
  auditLog: AuditEvent[] = [],
  conflicts: FactConflict[] = []
) {
  return {
    schemaVersion: "niyamvani.decision_pack.v1",
    generatedAt: new Date().toISOString(),
    watermarks: {
      officialSubmission: false,
      approvalImplied: false,
      notice:
        "DRAFT MOCK READINESS PACK — NOT AN OFFICIAL GOVERNMENT SUBMISSION. NO COMPLIANCE OR APPROVAL CERTIFICATION IS IMPLIED.",
    },
    packMetadata: {
      id: pack.id,
      version: pack.version,
      title: pack.title,
      authority: pack.authority,
      effectiveDate: pack.effectiveDate,
    },
    pathwayDecision: {
      pathwayId: evaluation.determinedPathway?.id ?? null,
      pathwayLabel: evaluation.determinedPathway?.label ?? "Unresolved — More Info or Escalation Required",
      formName: evaluation.determinedPathway?.formName ?? "TBD",
      confidence: evaluation.pathwayConfidence,
      readinessScore: evaluation.readinessScore,
      trace: evaluation.pathwayTrace,
    },
    verifiedBusinessFacts: Object.values(facts).map((f) => ({
      fieldId: f.fieldId,
      value: f.value,
      verificationStatus: f.verificationStatus ?? "EXTRACTED",
      provenance: f.provenance,
      confidence: f.confidence,
      ambiguous: Boolean(f.ambiguous),
      needsConfirmation: Boolean(f.needsConfirmation),
      confirmed: Boolean(f.confirmed),
      previousValue: f.previousValue ?? null,
      ambiguityReason: f.ambiguityReason ?? null,
      evidenceQuote: f.evidenceQuote ?? null,
      createdAt: f.createdAt ?? f.timestamp,
      updatedAt: f.updatedAt ?? f.timestamp,
    })),
    requirementMatrix: evaluation.requirements.map((r) => ({
      code: r.def.code,
      title: r.def.title,
      status: r.status,
      compliance: r.compliance,
      blocker: r.blocker,
      sourceIds: r.def.sourceIds,
      remediation: r.def.remediationEnglish,
      decisionTrace: r.trace,
    })),
    documentChecklist: evaluation.documents
      .filter((d) => d.status !== "inapplicable")
      .map((d) => ({
        id: d.def.id,
        name: d.def.name,
        status: d.status,
        uploaded: d.uploaded,
        verificationStatus: d.verificationStatus,
        uploadedFileName: d.uploadedFileName ?? null,
        sourceIds: d.def.sourceIds,
      })),
    escalations: evaluation.escalations
      .filter((e) => e.triggered)
      .map((e) => ({
        code: e.def.code,
        title: e.def.title,
        severity: e.def.severity,
        authorityBody: e.def.authorityBody,
        reason: e.def.reasonEnglish,
        questionsForAuthority: e.def.questionsForAuthority,
        sourceIds: e.def.sourceIds,
      })),
    conflicts,
    auditEvents: auditLog,
    auditTrailEventsCount: auditLog.length,
    uploadedDocumentsCount: uploadedDocs.length,
    officialSourcesReferenced: pack.sources
      .filter((s) => s.versionStatus !== "superseded")
      .map((s) => ({
        id: s.id,
        title: s.title,
        documentNumber: s.documentNumber ?? null,
        authorityTier: s.authorityTier ?? null,
        sectionOrClause: s.sectionOrClause ?? null,
        citation: s.citation,
        publicationDate: s.publicationDate ?? null,
        effectiveDate: s.effectiveDate,
        lastVerifiedDate: s.lastVerifiedDate ?? null,
        versionStatus: s.versionStatus ?? "current",
        verificationStatus: s.verificationStatus ?? "UNVERIFIED",
        url: s.url,
      })),
    unverifiedOrReviewSources: pack.sources
      .filter(
        (s) =>
          s.versionStatus !== "superseded" &&
          (s.verificationStatus ?? "UNVERIFIED") !== "VERIFIED"
      )
      .map((s) => ({
        id: s.id,
        title: s.title,
        authorityTier: s.authorityTier ?? null,
        verificationStatus: s.verificationStatus ?? "UNVERIFIED",
        versionStatus: s.versionStatus ?? "current",
      })),
    supersededSourcesSnapshot: pack.sources
      .filter((s) => s.versionStatus === "superseded")
      .map((s) => ({
        id: s.id,
        title: s.title,
        citation: s.citation,
        effectiveDate: s.effectiveDate,
        supersededDate: s.supersededDate ?? null,
        supersededBy: s.supersededBy ?? null,
      })),
  };
}
