import { z } from "zod";

export type TriBool = true | false | "unknown";

export type RequirementStatus =
  | "applicable"
  | "conditional"
  | "inapplicable"
  | "unresolved";

export type ComplianceState = "met" | "unmet" | "pending" | "not_applicable";

export type FactValue = string | number | boolean | string[] | null;

export type FactProvenance =
  | "voice_turn"
  | "text_turn"
  | "document_upload"
  | "manual_edit"
  | "profile_seed"
  | "scenario_step"
  | "system_derived";

export type AuthorityTier =
  | "statute"
  | "regulation"
  | "order"
  | "guideline"
  | "portal_guidance";

export type SourceVersionStatus =
  | "current"
  | "amended"
  | "superseded"
  | "pending_verification";

export type SourceVerificationStatus =
  | "VERIFIED"
  | "PARTIAL"
  | "UNVERIFIED"
  | "LEGAL_REVIEW_REQUIRED";

export interface SourceClause {
  id: string;
  title: string;
  citation: string;
  documentNumber?: string;
  authorityTier?: AuthorityTier;
  sectionOrClause?: string;
  publicationDate?: string;
  effectiveDate: string;
  supersededDate?: string;
  lastVerifiedDate?: string;
  versionStatus?: SourceVersionStatus;
  verificationStatus?: SourceVerificationStatus;
  supersedes?: string[];
  supersededBy?: string;
  url: string;
  excerpt: string;
  legacyNote?: string;
}

export interface DecisionTracePhase {
  phase: "applicability" | "conditional_scope" | "compliance";
  label: string;
  result: TriBool;
  satisfiedConditions: string[];
  unsatisfiedConditions: string[];
  unknownConditions: string[];
}

export interface DecisionTrace {
  ruleId: string;
  evaluatedFacts: {
    fieldId: string;
    value: FactValue | undefined;
    provenance?: FactProvenance;
    verificationStatus: VerificationStatus | "SYSTEM_DERIVED" | "MISSING";
  }[];
  phases?: DecisionTracePhase[];
  satisfiedConditions: string[];
  unsatisfiedConditions: string[];
  unknownConditions: string[];
  sourceIds: string[];
  sourceVersions: {
    id: string;
    title: string;
    sectionOrClause?: string;
    versionStatus?: SourceVersionStatus;
    verificationStatus?: SourceVerificationStatus;
    effectiveDate: string;
  }[];
  outcome: string;
  reason: string;
}

export interface FactOption {
  value: string;
  label: string;
  hinglishLabel: string;
}

export interface FactFieldDef {
  id: string;
  label: string;
  hinglishLabel: string;
  questionHinglish: string;
  questionEnglish: string;
  type: "boolean" | "number" | "enum" | "string" | "string_array";
  options?: FactOption[];
  unit?: string;
  category: "identity" | "activity" | "scale" | "geography" | "premises" | "compliance";
  priority: number;
  affectsPathway: boolean;
  requiredForDraft: boolean;
  sourceIds: string[];
  helperNote?: string;
}

export type Condition =
  | {
      op: "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "in" | "contains";
      field: string;
      value: string | number | boolean | string[];
    }
  | {
      op: "is_known" | "is_unknown" | "is_ambiguous";
      field: string;
    }
  | {
      op: "all" | "any";
      conditions: Condition[];
    }
  | {
      op: "not";
      condition: Condition;
    };

export const ConditionSchema: z.ZodType<Condition> = z.lazy(() =>
  z.union([
    z.object({
      op: z.enum(["eq", "neq", "gt", "gte", "lt", "lte", "in", "contains"]),
      field: z.string(),
      value: z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]),
    }),
    z.object({
      op: z.enum(["is_known", "is_unknown", "is_ambiguous"]),
      field: z.string(),
    }),
    z.object({
      op: z.enum(["all", "any"]),
      conditions: z.array(ConditionSchema),
    }),
    z.object({
      op: z.literal("not"),
      condition: ConditionSchema,
    }),
  ])
);

export interface PathwayDef {
  id: string;
  label: string;
  shortLabel: string;
  formName: string;
  authority: string;
  feeGuide: string;
  validity: string;
  summaryHinglish: string;
  summaryEnglish: string;
  accent: "emerald" | "amber" | "indigo" | "rose" | "slate";
  priority: number; // higher evaluated first
  trigger: Condition;
  requiredFacts: string[];
  sourceIds: string[];
  draftSections: {
    title: string;
    fields: { key: string; label: string; factId?: string; fixedValue?: string }[];
  }[];
}

export interface RequirementDef {
  id: string;
  code: string;
  title: string;
  category: "licensing" | "premises" | "safety" | "documentation" | "classification" | "filing";
  descriptionHinglish: string;
  descriptionEnglish: string;
  applicability: Condition;
  conditionalTrigger?: Condition;
  satisfaction?: Condition;
  blockerIfUnmet?: boolean;
  remediationHinglish: string;
  remediationEnglish: string;
  sourceIds: string[];
}

export interface DocumentDef {
  id: string;
  name: string;
  hinglishName: string;
  applicability: Condition;
  conditionalTrigger?: Condition;
  maxSizeNote: string;
  purposeHinglish: string;
  purposeEnglish: string;
  sourceIds: string[];
  evidenceHint?: string;
}

export interface EscalationRuleDef {
  id: string;
  code: string;
  title: string;
  severity: "critical" | "warning";
  authorityBody: string;
  trigger: Condition;
  reasonHinglish: string;
  reasonEnglish: string;
  questionsForAuthority: string[];
  sourceIds: string[];
}

export interface DemoScenarioStep {
  id: string;
  label: string;
  tag: "baseline" | "pathway_flip" | "missing_info" | "ambiguous" | "unmet" | "escalation" | "doc_conflict";
  userUtterance: string;
  extractedFacts: Record<string, FactValue>;
  ambiguousFields?: Record<string, string>;
  uploadedDocs?: string[];
  mockDocNote?: {
    docName: string;
    extractedSummary: string;
    conflictsWith?: string;
  };
  assistantNoteHinglish: string;
}

export interface DemoScenario {
  id: string;
  title: string;
  badge: string;
  description: string;
  ps3Requirement: string;
  initialBusinessName: string;
  steps: DemoScenarioStep[];
}

export interface JourneyPack {
  id: string;
  version: string;
  title: string;
  subtitle: string;
  authority: string;
  effectiveDate: string;
  lastVerifiedNote: string;
  supportedLanguages: string[];
  disclaimers: string[];
  sources: SourceClause[];
  factFields: FactFieldDef[];
  pathways: PathwayDef[];
  requirements: RequirementDef[];
  documents: DocumentDef[];
  escalationRules: EscalationRuleDef[];
  scenarios: DemoScenario[];
}

export const JourneyPackSchema = z.object({
  id: z.string().min(1),
  version: z.string().min(1),
  title: z.string().min(1),
  subtitle: z.string().min(1),
  authority: z.string().min(1),
  effectiveDate: z.string().min(1),
  lastVerifiedNote: z.string().min(1),
  supportedLanguages: z.array(z.string()).min(1),
  disclaimers: z.array(z.string()).min(1),
  sources: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      citation: z.string(),
      documentNumber: z.string().optional(),
      authorityTier: z.enum(["statute", "regulation", "order", "guideline", "portal_guidance"]).optional(),
      sectionOrClause: z.string().optional(),
      publicationDate: z.string().optional(),
      effectiveDate: z.string(),
      supersededDate: z.string().optional(),
      lastVerifiedDate: z.string().optional(),
      versionStatus: z.enum(["current", "amended", "superseded", "pending_verification"]).optional(),
      verificationStatus: z.enum(["VERIFIED", "PARTIAL", "UNVERIFIED", "LEGAL_REVIEW_REQUIRED"]).optional(),
      supersedes: z.array(z.string()).optional(),
      supersededBy: z.string().optional(),
      url: z
        .string()
        .refine((u) => /^https?:\/\//i.test(u.trim()), {
          message: "Source URL must start with http:// or https://",
        }),
      excerpt: z.string(),
      legacyNote: z.string().optional(),
    })
  ),
  factFields: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      hinglishLabel: z.string(),
      questionHinglish: z.string(),
      questionEnglish: z.string(),
      type: z.enum(["boolean", "number", "enum", "string", "string_array"]),
      options: z
        .array(
          z.object({
            value: z.string(),
            label: z.string(),
            hinglishLabel: z.string(),
          })
        )
        .optional(),
      unit: z.string().optional(),
      category: z.enum([
        "identity",
        "activity",
        "scale",
        "geography",
        "premises",
        "compliance",
      ]),
      priority: z.number(),
      affectsPathway: z.boolean(),
      requiredForDraft: z.boolean(),
      sourceIds: z.array(z.string()),
      helperNote: z.string().optional(),
    })
  ),
  pathways: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      shortLabel: z.string(),
      formName: z.string(),
      authority: z.string(),
      feeGuide: z.string(),
      validity: z.string(),
      summaryHinglish: z.string(),
      summaryEnglish: z.string(),
      accent: z.enum(["emerald", "amber", "indigo", "rose", "slate"]),
      priority: z.number(),
      trigger: ConditionSchema,
      requiredFacts: z.array(z.string()),
      sourceIds: z.array(z.string()),
      draftSections: z.array(
        z.object({
          title: z.string(),
          fields: z.array(
            z.object({
              key: z.string(),
              label: z.string(),
              factId: z.string().optional(),
              fixedValue: z.string().optional(),
            })
          ),
        })
      ),
    })
  ),
  requirements: z.array(
    z.object({
      id: z.string(),
      code: z.string(),
      title: z.string(),
      category: z.enum([
        "licensing",
        "premises",
        "safety",
        "documentation",
        "classification",
        "filing",
      ]),
      descriptionHinglish: z.string(),
      descriptionEnglish: z.string(),
      applicability: ConditionSchema,
      conditionalTrigger: ConditionSchema.optional(),
      satisfaction: ConditionSchema.optional(),
      blockerIfUnmet: z.boolean().optional(),
      remediationHinglish: z.string(),
      remediationEnglish: z.string(),
      sourceIds: z.array(z.string()),
    })
  ),
  documents: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      hinglishName: z.string(),
      applicability: ConditionSchema,
      conditionalTrigger: ConditionSchema.optional(),
      maxSizeNote: z.string(),
      purposeHinglish: z.string(),
      purposeEnglish: z.string(),
      sourceIds: z.array(z.string()),
      evidenceHint: z.string().optional(),
    })
  ),
  escalationRules: z.array(
    z.object({
      id: z.string(),
      code: z.string(),
      title: z.string(),
      severity: z.enum(["critical", "warning"]),
      authorityBody: z.string(),
      trigger: ConditionSchema,
      reasonHinglish: z.string(),
      reasonEnglish: z.string(),
      questionsForAuthority: z.array(z.string()),
      sourceIds: z.array(z.string()),
    })
  ),
  scenarios: z.array(z.any()),
});

export type VerificationStatus =
  | "UNVERIFIED"
  | "EXTRACTED"
  | "USER_CONFIRMED"
  | "DOCUMENT_SUPPORTED"
  | "CONFLICTED"
  | "NEEDS_CLARIFICATION";

export interface FactEntry {
  fieldId: string;
  value: FactValue;
  dataType?: "boolean" | "number" | "enum" | "string" | "string_array";
  provenance: FactProvenance;
  sourceRef?: string; // messageId or document fileName
  confidence: number; // 0 to 1
  evidenceQuote?: string;
  verificationStatus?: VerificationStatus;
  createdAt?: string;
  updatedAt?: string;
  previousValue?: FactValue;
  timestamp: string;
  ambiguous?: boolean;
  ambiguityReason?: string;
  needsConfirmation?: boolean; // true when confidence < threshold or user hasn't confirmed
  confirmed?: boolean; // explicitly confirmed by user
}

export interface ProfileUpdateSummary {
  timestamp: string;
  added: { fieldId: string; label: string; value: string }[];
  updated: { fieldId: string; label: string; before: string; after: string }[];
  conflictsCount: number;
  needsClarificationCount: number;
  recalculatedRules: boolean;
}

export interface FactConflict {
  id: string;
  fieldId: string;
  existingValue: FactValue;
  existingProvenance: FactProvenance;
  existingSourceRef?: string;
  existingQuote?: string;
  existingConfidence?: number;
  existingTimestamp?: string;
  existingVerificationStatus?: VerificationStatus;
  incomingValue: FactValue;
  incomingProvenance: FactProvenance;
  incomingSourceRef?: string;
  incomingQuote?: string;
  incomingConfidence?: number;
  incomingVerificationStatus?: VerificationStatus;
  resolution?: "pending" | "kept_existing" | "accepted_incoming" | "clarification_requested";
  resolved: boolean;
  timestamp: string;
  note: string;
}

export interface AuditEvent {
  id: string;
  timestamp: string;
  kind:
    | "fact_set"
    | "fact_changed"
    | "ambiguity_flagged"
    | "conflict_detected"
    | "pathway_changed"
    | "doc_uploaded"
    | "doc_verified"
    | "escalation_triggered"
    | "turn_processed"
    | "pack_switched";
  summary: string;
  detail?: string;
  before?: string;
  after?: string;
  sourceIds?: string[];
}

export interface PathwayDiff {
  timestamp: string;
  triggerSummary: string;
  fromPathwayId: string | null;
  fromPathwayLabel: string;
  toPathwayId: string | null;
  toPathwayLabel: string;
  changedFacts: {
    fieldId: string;
    label: string;
    before: string;
    after: string;
  }[];
  newlyApplicableReqs: string[];
  noLongerApplicableReqs: string[];
  newlyRequiredDocs: string[];
}

export interface EvaluatedRequirement {
  def: RequirementDef;
  status: RequirementStatus;
  compliance: ComplianceState;
  blocker: boolean;
  missingFields: string[];
  ambiguousFields: string[];
  trace: DecisionTrace;
}

export interface EvaluatedDocument {
  def: DocumentDef;
  status: RequirementStatus;
  uploaded: boolean;
  verificationStatus: "missing" | "uploaded_unverified" | "verified";
  uploadedFileName?: string;
  missingFields: string[];
}

export interface EvaluatedEscalation {
  def: EscalationRuleDef;
  triggered: boolean;
  uncertain: boolean;
}

export interface PathwayEvaluation {
  packId: string;
  packVersion: string;
  determinedPathway: PathwayDef | null;
  pathwayConfidence: "confirmed" | "provisional" | "needs_info" | "escalated";
  pathwayTrace: {
    pathwayId: string;
    label: string;
    result: TriBool;
    matchedReason: string;
    sourceIds: string[];
    trace: DecisionTrace;
  }[];
  requirements: EvaluatedRequirement[];
  documents: EvaluatedDocument[];
  escalations: EvaluatedEscalation[];
  missingPathwayFacts: FactFieldDef[];
  missingDraftFacts: FactFieldDef[];
  lowConfidenceFacts: FactEntry[];
  nextQuestion: FactFieldDef | null;
  blockers: EvaluatedRequirement[];
  readinessScore: number; // 0-100 deterministic readiness
  canDraftMockSubmission: boolean;
  counts: {
    applicable: number;
    conditional: number;
    inapplicable: number;
    unresolved: number;
    met: number;
    unmet: number;
    docsRequired: number;
    docsUploaded: number;
    escalationsTriggered: number;
  };
  authorityBoundaryNotice: string;
}

export interface ConversationMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  contentEnglish?: string;
  timestamp: string;
  channel?: "voice" | "text" | "document" | "scenario";
  sourceIds?: string[];
  factsExtracted?: {
    fieldId: string;
    value: FactValue;
    quote?: string;
    confidence?: number;
    ambiguous?: boolean;
    needsConfirmation?: boolean;
  }[];
  latencyMs?: number;
  aiLatencyMs?: number;
  ruleLatencyMs?: number;
  estimatedCostInr?: number;
  mode?: "gemini" | "local_fallback" | "scripted_demo";
  isScriptedDemo?: boolean;
  fallbackWarning?: string;
  retryPayload?: {
    kind: "turn" | "document";
    text?: string;
    channel?: "voice" | "text";
  };
}

export type DocVerificationState = "needs_confirmation" | "mapped_unverified" | "verified";

export interface UploadedDocRecord {
  id: string;
  docTypeId: string; // matches DocumentDef.id or "general"
  suggestedDocTypeId?: string;
  docTypeConfidence?: number;
  verificationStatus: DocVerificationState;
  fileName: string;
  mimeType: string;
  uploadedAt: string;
  extractedSummary: string;
  extractedFields: Record<string, FactValue>;
  conflictsDetected: string[];
  aiLatencyMs?: number;
  estimatedCostInr?: number;
  mode?: "gemini" | "local_fallback";
  warning?: string;
}

export interface TelemetryStats {
  totalTurns: number;
  docCalls: number;
  geminiCalls: number;
  localFallbackCalls: number;
  scriptedTurns: number;
  fallbackEvents: number;
  aiLatencyMsTotal: number;
  ruleLatencyMsTotal: number;
  avgAiLatencyMs: number;
  avgRuleLatencyMs: number;
  totalCostInr: number;
  lastMode: "gemini" | "local_fallback" | "scripted_demo" | null;
  citationChecksPassed: number;
  citationChecksSanitized: number;
}
