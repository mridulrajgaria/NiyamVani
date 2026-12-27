"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BUILTIN_PACKS, validateCustomPack } from "@/data/packs";
import {
  buildDecisionPackExport,
  computePathwayDiff,
  evaluatePack,
} from "@/engine/ruleEngine";
import {
  DOC_TYPE_CONFIDENCE_THRESHOLD,
  FACT_CONFIDENCE_THRESHOLD,
  MAX_CONTEXT_TURNS,
} from "@/lib/config";
import { mergeFactsIntoProfile } from "@/lib/factPipeline";
import {
  clearCaseFromStorage,
  loadCaseFromStorage,
  saveCaseToStorage,
} from "@/lib/persistence";
import type {
  AuditEvent,
  ConversationMessage,
  DemoScenario,
  DemoScenarioStep,
  FactConflict,
  FactEntry,
  FactProvenance,
  FactValue,
  JourneyPack,
  PathwayDiff,
  ProfileUpdateSummary,
  SourceClause,
  TelemetryStats,
  UploadedDocRecord,
} from "@/types/pack";
import { formatFactValue, makeId } from "@/lib/utils";
import { AppSidebar, type NavSection } from "./AppSidebar";
import { TopBar } from "./TopBar";
import { CaseSummaryRail } from "./CaseSummaryRail";
import { OverviewView } from "./OverviewView";
import { IntakeView } from "./IntakeView";
import {
  AuditFactsView,
  ComplianceMatrixView,
  DocumentVaultView,
  EscalationsView,
  MockDraftView,
} from "./ComplianceViews";
import { SourceDrawer } from "./SourceDrawer";
import { EvalModal } from "./EvalModal";
import { DraftAndEscalationModal } from "./DraftAndEscalationModal";
import { cn } from "@/lib/utils";

const EMPTY_TELEMETRY: TelemetryStats = {
  totalTurns: 0,
  docCalls: 0,
  geminiCalls: 0,
  localFallbackCalls: 0,
  scriptedTurns: 0,
  fallbackEvents: 0,
  aiLatencyMsTotal: 0,
  ruleLatencyMsTotal: 0,
  avgAiLatencyMs: 0,
  avgRuleLatencyMs: 0,
  totalCostInr: 0,
  lastMode: null,
  citationChecksPassed: 0,
  citationChecksSanitized: 0,
};

function buildWelcomeMessage(pack: JourneyPack): ConversationMessage {
  return {
    id: makeId("msg"),
    role: "assistant",
    content: `नमस्ते! मैं ${pack.title} के लिए आपकी गाइड हूँ। अपने व्यवसाय के बारे में बोलकर या लिखकर बताएँ — या ऊपर दिए गए उदाहरण से शुरुआत करें।`,
    contentEnglish: `Hello! I'm here to help you navigate ${pack.title}. Tell me about your business by voice or text, or try the example story above.`,
    timestamp: new Date().toISOString(),
    sourceIds: pack.sources.slice(0, 2).map((s) => s.id),
  };
}

export function NiyamVaniApp() {
  const [packs, setPacks] = useState<JourneyPack[]>(BUILTIN_PACKS);
  const [activePackId, setActivePackId] = useState<string>(BUILTIN_PACKS[0].id);
  const activePack = useMemo(
    () => packs.find((p) => p.id === activePackId) ?? packs[0],
    [packs, activePackId]
  );

  const [section, setSection] = useState<NavSection>("overview");
  const [helpTab, setHelpTab] = useState<"advisor" | "escalations">("advisor");
  const [lang, setLang] = useState<"hinglish" | "english">("hinglish");
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [demoMode, setDemoMode] = useState<"scripted" | "live">("scripted");

  const [facts, setFacts] = useState<Record<string, FactEntry>>({});
  const [uploadedDocs, setUploadedDocs] = useState<UploadedDocRecord[]>([]);
  const [conflicts, setConflicts] = useState<FactConflict[]>([]);
  const [auditLog, setAuditLog] = useState<AuditEvent[]>([]);
  const [messages, setMessages] = useState<ConversationMessage[]>([
    buildWelcomeMessage(BUILTIN_PACKS[0]),
  ]);
  const [lastDiff, setLastDiff] = useState<PathwayDiff | null>(null);
  const [completedStepIds, setCompletedStepIds] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  const [activeSource, setActiveSource] = useState<SourceClause | null>(null);
  const [evalOpen, setEvalOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [summaryDrawerOpen, setSummaryDrawerOpen] = useState(false);
  const [exportModal, setExportModal] = useState<{
    open: boolean;
    tab: "pack" | "draft" | "escalation";
  }>({ open: false, tab: "pack" });
  const [lastProfileUpdate, setLastProfileUpdate] = useState<ProfileUpdateSummary | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const [telemetry, setTelemetry] = useState<TelemetryStats>(EMPTY_TELEMETRY);

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((d) => setGeminiConfigured(Boolean(d.geminiConfigured)))
      .catch(() => {});
  }, []);

  // Switch document language & font family (Devanagari fonts for Hindi, Geist/Newsreader for English)
  useEffect(() => {
    const code = lang === "english" ? "en" : "hi";
    document.documentElement.lang = code;
    document.documentElement.dataset.lang = code;
  }, [lang]);

  // Restore non-document case state from prototype localStorage persistence once on mount
  useEffect(() => {
    const saved = loadCaseFromStorage();
    if (saved) {
      if (BUILTIN_PACKS.some((p) => p.id === saved.packId)) {
        setActivePackId(saved.packId);
      }
      setLang(saved.lang);
      setFacts(saved.facts);
      setConflicts(saved.conflicts);
      setAuditLog(saved.auditLog);
      if (saved.messages.length > 0) setMessages(saved.messages);
      setCompletedStepIds(new Set(saved.completedStepIds));
      setLastDiff(
        saved.lastDiff && saved.lastDiff.fromPathwayId !== saved.lastDiff.toPathwayId
          ? saved.lastDiff
          : null
      );
      setUploadedDocs(
        saved.uploadedDocMetadata.map((m) => ({ ...m, extractedFields: {} }))
      );
    }
    setHydrated(true);
  }, []);

  // Persist non-document case state on change (never stores API keys or raw files)
  useEffect(() => {
    if (!hydrated) return;
    saveCaseToStorage({
      packId: activePackId,
      lang,
      facts,
      conflicts,
      auditLog,
      messages,
      completedStepIds: Array.from(completedStepIds),
      lastDiff,
      uploadedDocMetadata: uploadedDocs.map(({ extractedFields: _unused, ...rest }) => {
        void _unused;
        return rest;
      }),
    });
  }, [hydrated, activePackId, lang, facts, conflicts, auditLog, messages, completedStepIds, lastDiff, uploadedDocs]);

  const evaluation = useMemo(
    () => evaluatePack(activePack, facts, uploadedDocs),
    [activePack, facts, uploadedDocs]
  );

  const businessName =
    (facts.business_name?.value ? String(facts.business_name.value) : null) ||
    "New Application";

  const speakText = useCallback(
    (raw: string) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(raw.replace(/\*\*/g, ""));
      u.lang = lang === "hinglish" ? "hi-IN" : "en-IN";
      u.rate = 1.02;
      window.speechSynthesis.speak(u);
    },
    [lang]
  );

  const resetSession = useCallback(
    (targetPack?: JourneyPack) => {
      const p = targetPack ?? activePack;
      clearCaseFromStorage();
      setFacts({});
      setUploadedDocs([]);
      setConflicts([]);
      setAuditLog([]);
      setLastDiff(null);
      setLastProfileUpdate(null);
      setFallbackNotice(null);
      setCompletedStepIds(new Set());
      setMessages([buildWelcomeMessage(p)]);
      setSection("overview");
      setHelpTab("advisor");
      setTelemetry(EMPTY_TELEMETRY);
    },
    [activePack]
  );

  const handleSelectPack = (id: string) => {
    setActivePackId(id);
    const p = packs.find((pk) => pk.id === id) ?? packs[0];
    resetSession(p);
    setAuditLog([
      {
        id: makeId("aud"),
        timestamp: new Date().toISOString(),
        kind: "pack_switched",
        summary: `Switched service guide to ${p.title} (v${p.version})`,
      },
    ]);
  };

  const handleUploadCustomPack = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text());
      const checked = validateCustomPack(parsed);
      if (!checked.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: makeId("msg"),
            role: "system",
            content: `Could not load guide: ${checked.error}`,
            timestamp: new Date().toISOString(),
          },
        ]);
        return;
      }
      setPacks((prev) => [...prev.filter((p) => p.id !== checked.pack.id), checked.pack]);
      setActivePackId(checked.pack.id);
      resetSession(checked.pack);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: makeId("msg"),
          role: "system",
          content: `Could not parse "${file.name}" as a valid Service Guide JSON.`,
          timestamp: new Date().toISOString(),
        },
      ]);
    }
  };

  /**
   * Authoritative structured fact merge via pure 10-step mergeFactsIntoProfile() pipeline.
   * Ensures precedence, provenance, verification statuses, and single source of truth across all views.
   */
  const applyFactUpdates = useCallback(
    (
      updates: {
        fieldId: string;
        value: FactValue;
        confidence: number;
        evidenceQuote?: string;
        ambiguous?: boolean;
        ambiguityReason?: string;
        isCorrection?: boolean;
      }[],
      provenance: FactProvenance,
      triggerSummary: string,
      extraDocs: UploadedDocRecord[] = uploadedDocs
    ) => {
      const ruleStart = performance.now();
      const prevEval = evaluatePack(activePack, facts, uploadedDocs);
      const now = new Date().toISOString();

      const merged = mergeFactsIntoProfile({
        pack: activePack,
        existingFacts: facts,
        candidates: updates,
        provenance,
        sourceRef: triggerSummary,
        now,
      });

      const { nextFacts, newEvents, newConflicts, conflictDescriptions, updateSummary } = merged;
      const nextEval = evaluatePack(activePack, nextFacts, extraDocs);
      const diff = computePathwayDiff(
        activePack,
        facts,
        nextFacts,
        prevEval,
        nextEval,
        triggerSummary
      );
      const ruleLatencyMs = Number((performance.now() - ruleStart).toFixed(2));

      if (prevEval.determinedPathway?.id !== nextEval.determinedPathway?.id) {
        newEvents.push({
          id: makeId("aud"),
          timestamp: now,
          kind: "pathway_changed",
          summary: "Recommended license updated",
          before: prevEval.determinedPathway?.shortLabel ?? "Unresolved",
          after: nextEval.determinedPathway?.shortLabel ?? "Unresolved",
        });
      }

      const newlyTriggeredEsc = nextEval.escalations.filter(
        (e) =>
          e.triggered &&
          !prevEval.escalations.find((pe) => pe.def.id === e.def.id && pe.triggered)
      );
      for (const esc of newlyTriggeredEsc) {
        newEvents.push({
          id: makeId("aud"),
          timestamp: now,
          kind: "escalation_triggered",
          summary: `Official review flagged: [${esc.def.code}] ${esc.def.title}`,
          sourceIds: esc.def.sourceIds,
        });
      }

      setFacts(nextFacts);
      if (newConflicts.length > 0) setConflicts((prev) => [...prev, ...newConflicts]);
      if (newEvents.length > 0) setAuditLog((prev) => [...prev, ...newEvents]);
      if (diff && diff.fromPathwayId !== diff.toPathwayId) setLastDiff(diff);
      if (
        updateSummary.added.length > 0 ||
        updateSummary.updated.length > 0 ||
        updateSummary.conflictsCount > 0 ||
        updateSummary.needsClarificationCount > 0
      ) {
        setLastProfileUpdate(updateSummary);
      }

      return { nextEval, diff, ruleLatencyMs, conflictDescriptions };
    },
    [activePack, facts, uploadedDocs]
  );

  const composeGroundedReply = (
    evalRes: ReturnType<typeof evaluatePack>,
    diff: PathwayDiff | null,
    llmHinglish?: string,
    llmEnglish?: string,
    conflictDescriptions: string[] = []
  ) => {
    const pw = evalRes.determinedPathway;
    const critEsc = evalRes.escalations.find((e) => e.triggered && e.def.severity === "critical");

    let hi = llmHinglish || "";
    let en = llmEnglish || "";

    if (conflictDescriptions.length > 0) {
      hi += `${hi ? " " : ""}⚠️ एक जानकारी पिछली जानकारी से मेल नहीं खा रही — कृपया 'व्यवसाय विवरण' में पुष्टि करें।`;
      en += `${en ? " " : ""}⚠️ A detail conflicts with earlier information and was NOT overwritten. Please resolve it in Business Details.`;
    }
    if (evalRes.lowConfidenceFacts.length > 0) {
      const names = evalRes.lowConfidenceFacts
        .map((f) => activePack.factFields.find((d) => d.id === f.fieldId)?.label ?? f.fieldId)
        .join(", ");
      hi += `${hi ? " " : ""}कृपया पुष्टि करें: ${names} (कम स्पष्टता के कारण अभी निर्णय में शामिल नहीं किया गया)।`;
      en += `${en ? " " : ""}Please confirm: ${names} (held from determining your license due to low confidence).`;
    }

    if (critEsc) {
      hi += `${hi ? " " : ""}${critEsc.def.reasonHinglish}`;
      en += `${en ? " " : ""}${critEsc.def.reasonEnglish}`;
    } else if (diff && diff.fromPathwayId !== diff.toPathwayId) {
      hi += `${hi ? " " : ""}आपका अनुशंसित लाइसेंस बदल गया है: ${diff.fromPathwayLabel} से ${diff.toPathwayLabel}। सूची अपडेट हो गई है।`;
      en += `${en ? " " : ""}Your recommended license updated from ${diff.fromPathwayLabel} to ${diff.toPathwayLabel}. Your checklist is now up to date.`;
    } else if (pw) {
      hi += `${hi ? " " : ""}आपके लिए उपयुक्त विकल्प: ${pw.label} (${pw.formName})।`;
      en += `${en ? " " : ""}Recommended option: ${pw.label} (${pw.formName}).`;
    } else {
      hi += `${hi ? " " : ""}सही लाइसेंस बताने के लिए थोड़ी और जानकारी चाहिए। नीचे दिया छोटा सवाल बताएँ।`;
      en += `${en ? " " : ""}A few more details are needed to pick the right license. Please answer the quick question below.`;
    }

    if (evalRes.blockers.length > 0) {
      hi += ` अभी ज़रूरी कदम बाकी है: ${evalRes.blockers.map((b) => b.def.title).join(", ")}।`;
      en += ` Still needed before applying: ${evalRes.blockers.map((b) => b.def.title).join(", ")}.`;
    }

    return { hi, en };
  };

  const recordTelemetry = useCallback(
    (entry: {
      kind: "turn" | "doc" | "scripted";
      mode: "gemini" | "local_fallback" | "scripted_demo";
      aiLatencyMs: number;
      ruleLatencyMs: number;
      costInr: number;
      citedPassed?: number;
      citedStripped?: number;
      hadFallbackWarning?: boolean;
    }) => {
      setTelemetry((prev) => {
        const totalTurns = prev.totalTurns + (entry.kind === "turn" || entry.kind === "scripted" ? 1 : 0);
        const docCalls = prev.docCalls + (entry.kind === "doc" ? 1 : 0);
        const liveAiCount =
          prev.geminiCalls + prev.localFallbackCalls + (entry.kind !== "scripted" ? 1 : 0);
        const aiLatencyMsTotal = prev.aiLatencyMsTotal + (entry.kind !== "scripted" ? entry.aiLatencyMs : 0);
        const ruleLatencyMsTotal = Number((prev.ruleLatencyMsTotal + entry.ruleLatencyMs).toFixed(2));
        const totalRuleEvents = totalTurns + docCalls;

        return {
          totalTurns,
          docCalls,
          geminiCalls: prev.geminiCalls + (entry.mode === "gemini" ? 1 : 0),
          localFallbackCalls: prev.localFallbackCalls + (entry.mode === "local_fallback" ? 1 : 0),
          scriptedTurns: prev.scriptedTurns + (entry.mode === "scripted_demo" ? 1 : 0),
          fallbackEvents: prev.fallbackEvents + (entry.hadFallbackWarning ? 1 : 0),
          aiLatencyMsTotal,
          ruleLatencyMsTotal,
          avgAiLatencyMs: liveAiCount > 0 ? Math.round(aiLatencyMsTotal / liveAiCount) : 0,
          avgRuleLatencyMs: totalRuleEvents > 0 ? Number((ruleLatencyMsTotal / totalRuleEvents).toFixed(2)) : 0,
          totalCostInr: Number((prev.totalCostInr + entry.costInr).toFixed(4)),
          lastMode: entry.mode,
          citationChecksPassed: prev.citationChecksPassed + (entry.citedPassed ?? 0),
          citationChecksSanitized: prev.citationChecksSanitized + (entry.citedStripped ?? 0),
        };
      });
    },
    []
  );

  const handleSendTurn = async (params: {
    text?: string;
    audioBase64?: string;
    audioMimeType?: string;
    channel: "voice" | "text";
  }) => {
    setBusy(true);
    try {
      const recentTurns = messages
        .filter((m) => m.role === "user" || m.role === "assistant")
        .slice(-MAX_CONTEXT_TURNS)
        .map((m) => ({
          role: m.role as "user" | "assistant",
          content: m.content.slice(0, 350),
        }));

      const res = await fetch("/api/turn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          packId: activePack.id,
          customPack: BUILTIN_PACKS.some((b) => b.id === activePack.id) ? undefined : activePack,
          text: params.text,
          audioBase64: params.audioBase64,
          audioMimeType: params.audioMimeType,
          currentFacts: facts,
          recentTurns,
          lastAskedFieldId: evaluation.nextQuestion?.id ?? null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || `Request failed (${res.status})`);

      if (data.warning) {
        setFallbackNotice(data.warning);
      } else if (data.mode === "gemini") {
        setFallbackNotice(null);
      }

      // Handle silent/empty audio response explicitly
      if (params.audioBase64 && !String(data.transcript || "").trim()) {
        setMessages((prev) => [
          ...prev,
          {
            id: makeId("msg"),
            role: "system",
            content:
              data.warning ||
              "We could not hear speech in that recording. Please try speaking closer to the mic or type below.",
            timestamp: new Date().toISOString(),
            mode: data.mode,
            fallbackWarning: data.warning,
          },
        ]);
        recordTelemetry({
          kind: "turn",
          mode: data.mode,
          aiLatencyMs: data.aiLatencyMs ?? data.latencyMs ?? 0,
          ruleLatencyMs: 0,
          costInr: data.estimatedCostInr ?? 0,
          hadFallbackWarning: data.mode === "local_fallback",
        });
        return;
      }

      const transcript = data.transcript || params.text || "";
      const userMsg: ConversationMessage = {
        id: makeId("msg"),
        role: "user",
        content: transcript,
        timestamp: new Date().toISOString(),
        channel: params.channel,
      };

      const { nextEval, diff, ruleLatencyMs, conflictDescriptions } = applyFactUpdates(
        data.facts ?? [],
        params.channel === "voice" ? "voice_turn" : "text_turn",
        params.channel === "voice" ? "Voice update" : "Chat update"
      );

      const { hi, en } = composeGroundedReply(
        nextEval,
        diff,
        data.assistantReplyHinglish,
        data.assistantReplyEnglish,
        conflictDescriptions
      );

      const citedSources: string[] = Array.from(
        new Set([
          ...(data.sourceIds ?? []),
          ...(nextEval.determinedPathway?.sourceIds ?? []),
          ...nextEval.escalations.filter((e) => e.triggered).flatMap((e) => e.def.sourceIds),
        ])
      ).slice(0, 4);

      const assistantMsg: ConversationMessage = {
        id: makeId("msg"),
        role: "assistant",
        content: hi,
        contentEnglish: en,
        timestamp: new Date().toISOString(),
        sourceIds: citedSources,
        factsExtracted: (data.facts ?? []).map(
          (f: { fieldId: string; value: FactValue; confidence?: number; ambiguous?: boolean }) => ({
            ...f,
            needsConfirmation: (f.confidence ?? 1) < FACT_CONFIDENCE_THRESHOLD,
          })
        ),
        latencyMs: (data.aiLatencyMs ?? data.latencyMs ?? 0) + ruleLatencyMs,
        aiLatencyMs: data.aiLatencyMs ?? data.latencyMs ?? 0,
        ruleLatencyMs,
        estimatedCostInr: data.estimatedCostInr,
        mode: data.mode,
        fallbackWarning: data.warning,
      };

      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      if (ttsEnabled) speakText(lang === "english" ? en : hi);

      recordTelemetry({
        kind: "turn",
        mode: data.mode,
        aiLatencyMs: data.aiLatencyMs ?? data.latencyMs ?? 0,
        ruleLatencyMs,
        costInr: data.estimatedCostInr ?? 0,
        citedPassed: citedSources.length,
        citedStripped: data.strippedCitations?.length ?? 0,
        hadFallbackWarning: Boolean(data.warning && data.mode === "local_fallback"),
      });
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: makeId("msg"),
          role: "system",
          content: `Could not process message: ${err instanceof Error ? err.message : "unknown error"}`,
          timestamp: new Date().toISOString(),
          retryPayload: params.text
            ? { kind: "turn", text: params.text, channel: params.channel }
            : undefined,
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const handleSendAudio = async (blob: Blob, fileName: string) => {
    if (!blob || blob.size < 256) {
      setMessages((prev) => [
        ...prev,
        {
          id: makeId("msg"),
          role: "system",
          content: `The recording "${fileName}" was empty. Please speak for at least a second and try again.`,
          timestamp: new Date().toISOString(),
        },
      ]);
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = String(reader.result ?? "").split(",")[1] ?? "";
      handleSendTurn({
        audioBase64: base64,
        audioMimeType: blob.type || "audio/webm",
        channel: "voice",
      });
    };
    reader.readAsDataURL(blob);
  };

  const handleUploadDoc = async (file: File) => {
    setBusy(true);
    try {
      const isText = file.type.startsWith("text/") || /\.(txt|csv)$/i.test(file.name);
      const textContent = isText ? await file.text() : undefined;
      const base64Data = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result ?? "").split(",")[1] ?? "");
        reader.readAsDataURL(file);
      });

      const res = await fetch("/api/document", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          packId: activePack.id,
          customPack: BUILTIN_PACKS.some((b) => b.id === activePack.id) ? undefined : activePack,
          fileName: file.name,
          mimeType: file.type || "application/octet-stream",
          base64Data,
          textContent,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || `Upload failed (${res.status})`);

      if (data.warning) setFallbackNotice(data.warning);

      const detectedId: string = data.detectedDocTypeId || "general";
      const docConf: number = data.docTypeConfidence ?? 0.3;
      const isConfidentType =
        detectedId !== "general" && docConf >= DOC_TYPE_CONFIDENCE_THRESHOLD;

      const newDoc: UploadedDocRecord = {
        id: makeId("doc"),
        // Never mark a doc verified just because it was uploaded!
        docTypeId: isConfidentType ? detectedId : "general",
        suggestedDocTypeId: detectedId !== "general" ? detectedId : undefined,
        docTypeConfidence: docConf,
        verificationStatus: isConfidentType ? "mapped_unverified" : "needs_confirmation",
        fileName: file.name,
        mimeType: file.type || "application/octet-stream",
        uploadedAt: new Date().toISOString(),
        extractedSummary: data.summary,
        extractedFields: Object.fromEntries(
          (data.extractedFields ?? []).map((x: { fieldId: string; value: FactValue }) => [
            x.fieldId,
            x.value,
          ])
        ),
        conflictsDetected: [],
        aiLatencyMs: data.aiLatencyMs ?? data.latencyMs ?? 0,
        estimatedCostInr: data.estimatedCostInr ?? 0,
        mode: data.mode,
        warning: data.warning,
      };

      const nextDocs = [...uploadedDocs, newDoc];
      const { ruleLatencyMs, conflictDescriptions } = applyFactUpdates(
        data.extractedFields ?? [],
        "document_upload",
        `Document: ${file.name}`,
        nextDocs
      );

      if (conflictDescriptions.length > 0) {
        newDoc.conflictsDetected = conflictDescriptions;
      }
      setUploadedDocs(nextDocs);
      setAuditLog((prev) => [
        ...prev,
        {
          id: makeId("aud"),
          timestamp: new Date().toISOString(),
          kind: "doc_uploaded",
          summary: `Uploaded ${file.name} (${
            data.mode === "gemini" ? "Gemini scan" : "Offline fallback"
          })`,
          detail: data.summary,
        },
      ]);

      recordTelemetry({
        kind: "doc",
        mode: data.mode,
        aiLatencyMs: data.aiLatencyMs ?? data.latencyMs ?? 0,
        ruleLatencyMs,
        costInr: data.estimatedCostInr ?? 0,
        hadFallbackWarning: Boolean(data.warning && data.mode === "local_fallback"),
      });

      const suggestedName =
        activePack.documents.find((d) => d.id === detectedId)?.name ?? "General / Unassigned";

      setMessages((prev) => [
        ...prev,
        {
          id: makeId("msg"),
          role: "user",
          content: `Attached document: ${file.name}`,
          timestamp: new Date().toISOString(),
          channel: "document",
        },
        {
          id: makeId("msg"),
          role: "assistant",
          content: `${data.summary}\nDocument type: ${suggestedName} (${
            isConfidentType ? "mapped — pending verification" : "please confirm type in Documents"
          }).${
            conflictDescriptions.length > 0
              ? `\nMismatch detected — prior info was preserved. Check Business Details to resolve.`
              : ""
          }`,
          timestamp: new Date().toISOString(),
          mode: data.mode,
          aiLatencyMs: data.aiLatencyMs ?? data.latencyMs ?? 0,
          ruleLatencyMs,
          estimatedCostInr: data.estimatedCostInr ?? 0,
          fallbackWarning: data.warning,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: makeId("msg"),
          role: "system",
          content: `Document error: ${err instanceof Error ? err.message : "unknown error"}`,
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateDocType = (docId: string, newDocTypeId: string, markVerified = false) => {
    setUploadedDocs((prev) =>
      prev.map((d) =>
        d.id === docId
          ? {
              ...d,
              docTypeId: newDocTypeId,
              verificationStatus:
                newDocTypeId === "general"
                  ? "needs_confirmation"
                  : markVerified
                  ? "verified"
                  : "mapped_unverified",
            }
          : d
      )
    );
    setAuditLog((prev) => [
      ...prev,
      {
        id: makeId("aud"),
        timestamp: new Date().toISOString(),
        kind: markVerified ? "doc_verified" : "doc_uploaded",
        summary: markVerified
          ? `Document marked verified (${newDocTypeId})`
          : `Document mapping confirmed as ${newDocTypeId}`,
      },
    ]);
  };

  /**
   * Demo walkthrough runner:
   * - In "live" mode: sends the scenario's real user utterance to POST /api/turn!
   * - In "scripted" mode: clearly labeled "Scripted Demo" injection passing through the real deterministic rule engine.
   */
  const handleRunScenarioStep = async (scenario: DemoScenario, step: DemoScenarioStep) => {
    if (demoMode === "live") {
      setCompletedStepIds((prev) => new Set(prev).add(step.id));
      await handleSendTurn({ text: step.userUtterance, channel: "text" });
      return;
    }

    const updates = Object.entries(step.extractedFacts).map(([fieldId, value]) => ({
      fieldId,
      value,
      confidence: step.ambiguousFields?.[fieldId] ? 0.62 : 0.95,
      evidenceQuote: `[Scripted Demo: ${scenario.id}/${step.id}] ${step.userUtterance.slice(0, 60)}`,
      ambiguous: Boolean(step.ambiguousFields?.[fieldId]),
      ambiguityReason: step.ambiguousFields?.[fieldId],
    }));

    let nextDocs = uploadedDocs;
    if (step.mockDocNote) {
      nextDocs = [
        ...uploadedDocs,
        {
          id: makeId("doc"),
          docTypeId: "general",
          verificationStatus: "needs_confirmation",
          fileName: step.mockDocNote.docName,
          mimeType: "application/pdf",
          uploadedAt: new Date().toISOString(),
          extractedSummary: `[Scripted Demo] ${step.mockDocNote.extractedSummary}`,
          extractedFields: { annual_turnover_inr: 16_500_000 },
          conflictsDetected: step.mockDocNote.conflictsWith ? [step.mockDocNote.conflictsWith] : [],
          mode: "local_fallback",
        },
      ];
      setUploadedDocs(nextDocs);
    }

    const { nextEval, ruleLatencyMs } = applyFactUpdates(
      updates,
      step.mockDocNote ? "document_upload" : "scenario_step",
      `[Scripted] ${step.label}`,
      nextDocs
    );

    const sources = Array.from(
      new Set([
        ...(nextEval.determinedPathway?.sourceIds ?? []),
        ...nextEval.escalations.filter((e) => e.triggered).flatMap((e) => e.def.sourceIds),
      ])
    ).slice(0, 4);

    setMessages((prev) => [
      ...prev,
      {
        id: makeId("msg"),
        role: "user",
        content: step.userUtterance,
        timestamp: new Date().toISOString(),
        channel: "scenario",
        isScriptedDemo: true,
        mode: "scripted_demo",
      },
      {
        id: makeId("msg"),
        role: "assistant",
        content: step.assistantNoteHinglish,
        timestamp: new Date().toISOString(),
        sourceIds: sources,
        factsExtracted: updates,
        aiLatencyMs: 0,
        ruleLatencyMs,
        mode: "scripted_demo",
        isScriptedDemo: true,
      },
    ]);

    recordTelemetry({
      kind: "scripted",
      mode: "scripted_demo",
      aiLatencyMs: 0,
      ruleLatencyMs,
      costInr: 0,
      citedPassed: sources.length,
    });

    setCompletedStepIds((prev) => new Set(prev).add(step.id));
    if (ttsEnabled) speakText(step.assistantNoteHinglish);
  };

  const handleDownloadJson = () => {
    const obj = buildDecisionPackExport(
      activePack,
      facts,
      evaluation,
      uploadedDocs,
      auditLog,
      conflicts
    );
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `niyamvani-decision-pack-${activePack.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUpdateFact = (fieldId: string, value: FactValue) => {
    applyFactUpdates(
      [{ fieldId, value, confidence: 1, evidenceQuote: "Edited in Business Details" }],
      "manual_edit",
      `Edited ${fieldId}`
    );
  };

  const handleConfirmFact = (fieldId: string) => {
    const existing = facts[fieldId];
    if (!existing) return;
    applyFactUpdates(
      [
        {
          fieldId,
          value: existing.value,
          confidence: 1,
          evidenceQuote: existing.evidenceQuote ?? "Confirmed by user",
          ambiguous: false,
        },
      ],
      "manual_edit",
      `Confirmed ${fieldId}`
    );
  };

  const handleToggleMockDoc = (docId: string, docName: string) => {
    setUploadedDocs((prev) => {
      if (prev.some((d) => d.docTypeId === docId)) return prev.filter((d) => d.docTypeId !== docId);
      return [
        ...prev,
        {
          id: makeId("doc"),
          docTypeId: docId,
          verificationStatus: "mapped_unverified",
          fileName: `${docName.slice(0, 28).replace(/\W+/g, "_")}.pdf`,
          mimeType: "application/pdf",
          uploadedAt: new Date().toISOString(),
          extractedSummary: "Marked ready manually by user (not verified by officer).",
          extractedFields: {},
          conflictsDetected: [],
        },
      ];
    });
  };

  const handleResolveConflict = (conflictId: string, acceptIncoming: boolean) => {
    const conf = conflicts.find((c) => c.id === conflictId);
    if (!conf) return;
    setConflicts((prev) =>
      prev.map((c) =>
        c.id === conflictId
          ? {
              ...c,
              resolved: true,
              resolution: acceptIncoming ? "accepted_incoming" : "kept_existing",
            }
          : c
      )
    );
    applyFactUpdates(
      [
        {
          fieldId: conf.fieldId,
          value: acceptIncoming ? conf.incomingValue : conf.existingValue,
          confidence: 1,
          evidenceQuote: acceptIncoming
            ? `Resolved: accepted ${conf.incomingSourceRef ?? conf.incomingProvenance}`
            : `Resolved: kept ${conf.existingSourceRef ?? conf.existingProvenance}`,
        },
      ],
      "manual_edit",
      `Resolved conflict: ${conf.fieldId}`
    );
  };

  const handleRequestClarification = (conflictId: string) => {
    const conf = conflicts.find((c) => c.id === conflictId);
    if (!conf) return;
    setConflicts((prev) =>
      prev.map((c) =>
        c.id === conflictId
          ? { ...c, resolved: true, resolution: "clarification_requested" }
          : c
      )
    );
    setFacts((prev) => {
      const existing = prev[conf.fieldId];
      if (!existing) return prev;
      return {
        ...prev,
        [conf.fieldId]: {
          ...existing,
          verificationStatus: "NEEDS_CLARIFICATION",
          needsConfirmation: true,
          ambiguous: true,
          ambiguityReason: `Clarification requested between "${formatFactValue(
            conf.existingValue
          )}" and "${formatFactValue(conf.incomingValue)}".`,
          updatedAt: new Date().toISOString(),
        },
      };
    });
    setAuditLog((prev) => [
      ...prev,
      {
        id: makeId("aud"),
        timestamp: new Date().toISOString(),
        kind: "ambiguity_flagged",
        summary: `Clarification requested on conflict for ${conf.fieldId}`,
        before: formatFactValue(conf.existingValue),
        after: formatFactValue(conf.incomingValue),
      },
    ]);
  };

  const openSource = (sourceId: string) => {
    setActiveSource(activePack.sources.find((s) => s.id === sourceId) ?? null);
  };

  return (
    <div className="flex h-dvh overflow-hidden bg-[#F6F3EB]">
      <AppSidebar
        packs={packs}
        activePack={activePack}
        onSelectPack={handleSelectPack}
        onUploadCustomPack={handleUploadCustomPack}
        activeSection={section}
        onSelectSection={setSection}
        counts={{
          activeRules: evaluation.counts.applicable + evaluation.counts.conditional,
          docsUploaded: evaluation.counts.docsUploaded,
          docsRequired: evaluation.counts.docsRequired,
          conflicts: conflicts.filter((c) => !c.resolved).length + evaluation.lowConfidenceFacts.length,
          escalations: evaluation.counts.escalationsTriggered,
        }}
        geminiConfigured={geminiConfigured}
        onOpenEval={() => setEvalOpen(true)}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        lang={lang}
        onChangeLang={setLang}
        ttsEnabled={ttsEnabled}
        onToggleTts={() => setTtsEnabled((t) => !t)}
        onReset={() => resetSession()}
      />

      <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar
          businessName={businessName}
          activeSection={section}
          pathwayLabel={evaluation.determinedPathway?.shortLabel ?? null}
          readinessScore={evaluation.readinessScore}
          hasAlert={
            evaluation.counts.escalationsTriggered > 0 ||
            evaluation.lowConfidenceFacts.length > 0 ||
            conflicts.some((c) => !c.resolved)
          }
          lang={lang}
          onChangeLang={setLang}
          ttsEnabled={ttsEnabled}
          onToggleTts={() => setTtsEnabled((t) => !t)}
          onExportPack={() => setExportModal({ open: true, tab: "pack" })}
          onReset={() => resetSession()}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onOpenSummary={() => setSummaryDrawerOpen(true)}
        />

        <main className="min-h-0 min-w-0 flex-1 overflow-hidden">
          {section === "overview" && (
            <OverviewView
              pack={activePack}
              lang={lang}
              facts={facts}
              conflicts={conflicts}
              evaluation={evaluation}
              lastDiff={lastDiff}
              onNavigate={setSection}
              onOpenHelpDesk={() => {
                setHelpTab("advisor");
                setSection("help");
              }}
              onSendQuickPrompt={(t) => {
                setHelpTab("advisor");
                setSection("help");
                void handleSendTurn({ text: t, channel: "text" });
              }}
              onUpdateFact={handleUpdateFact}
              onRunScenarioStep={(scenario, step) => {
                setHelpTab("advisor");
                setSection("help");
                void handleRunScenarioStep(scenario, step);
              }}
              onOpenSource={openSource}
              onOpenExport={(tab) => setExportModal({ open: true, tab })}
            />
          )}
          {section === "business" && (
            <AuditFactsView
              pack={activePack}
              lang={lang}
              facts={facts}
              conflicts={conflicts}
              auditLog={auditLog}
              onUpdateFact={handleUpdateFact}
              onConfirmFact={handleConfirmFact}
              onResolveConflict={handleResolveConflict}
              onRequestClarification={handleRequestClarification}
            />
          )}
          {section === "requirements" && (
            <ComplianceMatrixView
              pack={activePack}
              lang={lang}
              evaluation={evaluation}
              onOpenSource={openSource}
            />
          )}
          {section === "documents" && (
            <DocumentVaultView
              pack={activePack}
              lang={lang}
              evaluation={evaluation}
              uploadedDocs={uploadedDocs}
              onToggleMockDoc={handleToggleMockDoc}
              onUpdateDocType={handleUpdateDocType}
              onUploadFile={handleUploadDoc}
              onOpenSource={openSource}
            />
          )}
          {section === "application" && (
            <MockDraftView
              pack={activePack}
              lang={lang}
              facts={facts}
              evaluation={evaluation}
              onDownloadJson={handleDownloadJson}
              onPrint={() => window.print()}
            />
          )}
          {section === "help" && (
            <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[#F6F3EB]">
              <div className="shrink-0 border-b border-[#E2DDD0] bg-[#FFFFFF] px-4 sm:px-6 lg:px-10">
                <div className="mx-auto flex max-w-3xl items-center gap-6 text-[13px]">
                  <button
                    type="button"
                    onClick={() => setHelpTab("advisor")}
                    className={cn(
                      "-mb-px border-b-2 py-2.5 transition",
                      helpTab === "advisor"
                        ? "border-[#214B3B] font-semibold text-[#214B3B]"
                        : "border-transparent text-[#6E7872] hover:text-[#29352E]"
                    )}
                  >
                    {lang === "english" ? "Help Desk" : "सहायता डेस्क"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setHelpTab("escalations")}
                    className={cn(
                      "-mb-px inline-flex items-center gap-1.5 border-b-2 py-2.5 transition",
                      helpTab === "escalations"
                        ? "border-[#214B3B] font-semibold text-[#214B3B]"
                        : "border-transparent text-[#6E7872] hover:text-[#29352E]"
                    )}
                  >
                    <span>{lang === "english" ? "Needs Official Help" : "अधिकारी से पूछें"}</span>
                    {evaluation.counts.escalationsTriggered > 0 && (
                      <span className="text-[11.5px] font-semibold tabular-nums text-[#843B21]">
                        {evaluation.counts.escalationsTriggered}
                      </span>
                    )}
                  </button>
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-hidden">
                {helpTab === "advisor" ? (
                  <IntakeView
                    pack={activePack}
                    lang={lang}
                    messages={messages}
                    nextQuestion={evaluation.nextQuestion}
                    lastDiff={lastDiff}
                    lastProfileUpdate={lastProfileUpdate}
                    onDismissProfileUpdate={() => setLastProfileUpdate(null)}
                    busy={busy}
                    fallbackNotice={fallbackNotice}
                    onDismissFallback={() => setFallbackNotice(null)}
                    demoMode={demoMode}
                    onChangeDemoMode={setDemoMode}
                    onSendText={(t, ch) => handleSendTurn({ text: t, channel: ch ?? "text" })}
                    onSendAudio={handleSendAudio}
                    onUploadDoc={handleUploadDoc}
                    onRunScenarioStep={handleRunScenarioStep}
                    completedStepIds={completedStepIds}
                    onOpenSource={openSource}
                    onSpeak={speakText}
                    geminiConfigured={geminiConfigured}
                  />
                ) : (
                  <EscalationsView
                    pack={activePack}
                    lang={lang}
                    evaluation={evaluation}
                    onOpenSource={openSource}
                  />
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      <CaseSummaryRail
        pack={activePack}
        lang={lang}
        facts={facts}
        evaluation={evaluation}
        lastDiff={lastDiff}
        onOpenSource={openSource}
        onNavigate={(sec) => {
          setSection(sec);
          if (sec === "help" && evaluation.counts.escalationsTriggered > 0) {
            setHelpTab("escalations");
          }
        }}
        onOpenExport={(tab) => setExportModal({ open: true, tab })}
        drawerOpen={summaryDrawerOpen}
        onCloseDrawer={() => setSummaryDrawerOpen(false)}
      />

      <SourceDrawer source={activeSource} lang={lang} onClose={() => setActiveSource(null)} />
      <EvalModal open={evalOpen} onClose={() => setEvalOpen(false)} telemetry={telemetry} />
      <DraftAndEscalationModal
        open={exportModal.open}
        lang={lang}
        initialTab={exportModal.tab}
        onClose={() => setExportModal((s) => ({ ...s, open: false }))}
        pack={activePack}
        facts={facts}
        evaluation={evaluation}
        uploadedDocs={uploadedDocs}
        conflicts={conflicts}
        auditLog={auditLog}
      />
    </div>
  );
}
