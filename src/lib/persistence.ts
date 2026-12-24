import type {
  AuditEvent,
  ConversationMessage,
  FactConflict,
  FactEntry,
  PathwayDiff,
  UploadedDocRecord,
} from "@/types/pack";

/**
 * PROTOTYPE BROWSER PERSISTENCE (localStorage)
 * NOTE: Not production-grade secure storage. Never persists API keys, raw base64 files,
 * or sensitive document contents. Only non-document case state metadata is saved.
 */
export const STORAGE_KEY = "niyamvani.case_state.v1";

export interface PersistedCaseState {
  version: 1;
  savedAt: string;
  packId: string;
  lang: "hinglish" | "english";
  facts: Record<string, FactEntry>;
  conflicts: FactConflict[];
  auditLog: AuditEvent[];
  messages: ConversationMessage[];
  completedStepIds: string[];
  lastDiff: PathwayDiff | null;
  uploadedDocMetadata: Omit<UploadedDocRecord, "extractedFields">[];
}

export function serializeCaseState(state: Omit<PersistedCaseState, "version" | "savedAt">): string {
  const payload: PersistedCaseState = {
    version: 1,
    savedAt: new Date().toISOString(),
    ...state,
    // Strip large retry payloads and never store audio/file blobs
    messages: state.messages.slice(-60).map((m) => ({
      ...m,
      retryPayload: undefined,
    })),
    uploadedDocMetadata: state.uploadedDocMetadata.map((d) => ({
      id: d.id,
      docTypeId: d.docTypeId,
      suggestedDocTypeId: d.suggestedDocTypeId,
      docTypeConfidence: d.docTypeConfidence,
      verificationStatus: d.verificationStatus,
      fileName: d.fileName,
      mimeType: d.mimeType,
      uploadedAt: d.uploadedAt,
      extractedSummary: d.extractedSummary,
      conflictsDetected: d.conflictsDetected,
      aiLatencyMs: d.aiLatencyMs,
      estimatedCostInr: d.estimatedCostInr,
      mode: d.mode,
      warning: d.warning,
    })),
  };
  return JSON.stringify(payload);
}

export function deserializeCaseState(raw: string | null): PersistedCaseState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<PersistedCaseState>;
    if (parsed.version !== 1 || typeof parsed.packId !== "string" || !parsed.facts) {
      return null;
    }
    return {
      version: 1,
      savedAt: typeof parsed.savedAt === "string" ? parsed.savedAt : new Date().toISOString(),
      packId: parsed.packId,
      lang: parsed.lang === "english" ? "english" : "hinglish",
      facts: parsed.facts,
      conflicts: Array.isArray(parsed.conflicts) ? parsed.conflicts : [],
      auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : [],
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      completedStepIds: Array.isArray(parsed.completedStepIds) ? parsed.completedStepIds : [],
      lastDiff: parsed.lastDiff ?? null,
      uploadedDocMetadata: Array.isArray(parsed.uploadedDocMetadata)
        ? parsed.uploadedDocMetadata
        : [],
    };
  } catch {
    return null;
  }
}

export function saveCaseToStorage(state: Omit<PersistedCaseState, "version" | "savedAt">): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, serializeCaseState(state));
  } catch {
    // Ignore storage quota errors cleanly in prototype mode
  }
}

export function loadCaseFromStorage(): PersistedCaseState | null {
  if (typeof window === "undefined") return null;
  try {
    return deserializeCaseState(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

export function clearCaseFromStorage(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
