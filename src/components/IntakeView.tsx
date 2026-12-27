"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Check,
  ChevronDown,
  FileAudio,
  Loader2,
  Mic,
  Paperclip,
  RotateCcw,
  Square,
  Volume2,
  X,
} from "lucide-react";
import type {
  ConversationMessage,
  DemoScenario,
  DemoScenarioStep,
  FactFieldDef,
  JourneyPack,
  PathwayDiff,
  ProfileUpdateSummary,
} from "@/types/pack";
import { cn, formatFactValue } from "@/lib/utils";

interface IntakeViewProps {
  pack: JourneyPack;
  lang: "hinglish" | "english";
  messages: ConversationMessage[];
  nextQuestion: FactFieldDef | null;
  lastDiff: PathwayDiff | null;
  lastProfileUpdate: ProfileUpdateSummary | null;
  onDismissProfileUpdate: () => void;
  busy: boolean;
  fallbackNotice: string | null;
  onDismissFallback: () => void;
  demoMode: "scripted" | "live";
  onChangeDemoMode: (m: "scripted" | "live") => void;
  onSendText: (text: string, channel?: "voice" | "text") => void;
  onSendAudio: (blob: Blob, fileName: string) => void;
  onUploadDoc: (file: File) => void;
  onRunScenarioStep: (scenario: DemoScenario, step: DemoScenarioStep) => void;
  completedStepIds: Set<string>;
  onOpenSource: (sourceId: string) => void;
  onSpeak: (text: string) => void;
  geminiConfigured: boolean;
}

const MODE_LABEL: Record<string, { labelEn: string; labelHi: string; cls: string }> = {
  gemini: { labelEn: "Live advisor", labelHi: "लाइव सहायक", cls: "text-[#214B3B]" },
  local_fallback: { labelEn: "Quick helper", labelHi: "ऑफ़लाइन सहायक", cls: "text-[#6D4908]" },
  scripted_demo: { labelEn: "Example", labelHi: "उदाहरण", cls: "text-[#3D5F75]" },
};

function friendlySourceLabel(title: string, fallbackId: string): string {
  const cleaned = title
    .replace(/^FSS\s*\([^)]+\)\s*/i, "FSS ")
    .split("—")[0]
    .trim();
  return cleaned.length > 38 ? `${cleaned.slice(0, 36).trim()}…` : cleaned || fallbackId;
}

function shortStepLabel(label: string, isHi: boolean): string {
  const clean = label
    .replace(/^\d+\.\s*/, "")
    .split("→")[0]
    .replace("Hinglish Voice Intake", isHi ? "आवाज़ इनपुट" : "Voice intake")
    .replace("Fact Change", isHi ? "बदलाव" : "Fact Change")
    .replace("Missing Info & Unmet Prerequisite", isHi ? "बाकी कागज़" : "Missing papers")
    .replace("Ambiguous Fact + Doc Conflict", isHi ? "अंतर जाँच" : "Doc mismatch")
    .replace("Out-of-Authority Escalation", isHi ? "अधिकारी सहायता" : "Officer help")
    .trim();
  return clean;
}

export function IntakeView({
  pack,
  lang,
  messages,
  nextQuestion,
  lastDiff,
  lastProfileUpdate,
  onDismissProfileUpdate,
  busy,
  fallbackNotice,
  onDismissFallback,
  demoMode,
  onChangeDemoMode,
  onSendText,
  onSendAudio,
  onUploadDoc,
  onRunScenarioStep,
  completedStepIds,
  onOpenSource,
  onSpeak,
  geminiConfigured,
}: IntakeViewProps) {
  const [input, setInput] = useState("");
  const [recording, setRecording] = useState(false);
  const [recordingHint, setRecordingHint] = useState<string | null>(null);
  const [activeScenarioIdx, setActiveScenarioIdx] = useState(0);
  const [showSampleBar, setShowSampleBar] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const speechRecRef = useRef<{ stop: () => void } | null>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const isHi = lang !== "english";
  const activeScenario = pack.scenarios[activeScenarioIdx] ?? pack.scenarios[0];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, busy]);

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // ignore
      }
      speechRecRef.current = null;
    }
    setRecording(false);
    setRecordingHint(null);
  };

  const startRecording = async () => {
    if (recording) {
      stopRecording();
      return;
    }

    if (
      geminiConfigured &&
      typeof navigator !== "undefined" &&
      navigator.mediaDevices?.getUserMedia
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mr = new MediaRecorder(stream);
        chunksRef.current = [];
        mr.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunksRef.current.push(ev.data);
        };
        mr.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          const blob = new Blob(chunksRef.current, { type: mr.mimeType || "audio/webm" });
          if (blob.size > 500) onSendAudio(blob, "voice-note.webm");
        };
        mediaRecorderRef.current = mr;
        mr.start();
        setRecording(true);
        setRecordingHint("Listening… speak naturally in Hinglish or English, then tap stop.");
        return;
      } catch {
        // fallback below
      }
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: (e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: (e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };

    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setRecordingHint("Mic isn’t available here — type below or upload a voice note.");
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = "en-IN";
      rec.interimResults = true;
      rec.continuous = false;
      let latest = "";
      rec.onresult = (e) => {
        const parts: string[] = [];
        for (let i = 0; i < e.results.length; i++) parts.push(e.results[i][0].transcript);
        latest = parts.join(" ");
        setInput(latest);
      };
      rec.onerror = () => {
        setRecording(false);
        setRecordingHint("Could not hear clearly. Please edit the text or try again.");
      };
      rec.onend = () => {
        setRecording(false);
        setRecordingHint(null);
        if (latest.trim().length > 2) {
          onSendText(latest.trim(), "voice");
          setInput("");
        }
      };
      speechRecRef.current = rec;
      rec.start();
      setRecording(true);
      setRecordingHint("Listening in Hinglish / English…");
    } catch {
      setRecording(false);
      setRecordingHint("Please allow microphone access in your browser.");
    }
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || busy) return;
    onSendText(input.trim(), "text");
    setInput("");
  };

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[#F6F3EB]">
      {/* Subtle collapsible Sample Walkthrough strip */}
      {activeScenario && (
        <div className="shrink-0 border-b border-[#E2DDD0] bg-[#FFFFFF]/75 px-4 py-2 sm:px-6 lg:px-10">
          <div className="mx-auto max-w-3xl">
            <div className="flex flex-nowrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowSampleBar((v) => !v)}
                className="inline-flex min-w-0 items-center gap-1.5 text-left text-[12px] font-medium text-[#5B665F] transition hover:text-[#214B3B]"
              >
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 shrink-0 transition-transform",
                    showSampleBar && "rotate-180"
                  )}
                />
                <span className="truncate">
                  {isHi ? "उदाहरण कहानी: " : "Try sample story: "}
                  {activeScenario.title.replace(/^Full \d+-Scene Winning Demo:\s*/i, "")}
                </span>
              </button>
              <span className="shrink-0 whitespace-nowrap text-[11px] font-medium text-[#214B3B]">
                {demoMode === "scripted"
                  ? isHi
                    ? "निर्देशित मोड"
                    : "Guided mode"
                  : isHi
                  ? "लाइव मोड"
                  : "Live mode"}
              </span>
            </div>

            {showSampleBar && (
              <div className="animate-reveal mt-2.5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2DDD0] pt-2.5">
                <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
                  <button
                    type="button"
                    onClick={() => onChangeDemoMode("scripted")}
                    className={cn(
                      "rounded-[5px] px-2 py-0.5 font-medium transition",
                      demoMode === "scripted"
                        ? "bg-[#E6EEF2] text-[#35566B]"
                        : "text-[#6E7872] hover:text-[#29352E]"
                    )}
                  >
                      {isHi ? "निर्देशित" : "Guided"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeDemoMode("live")}
                    className={cn(
                      "rounded-[5px] px-2 py-0.5 font-medium transition",
                      demoMode === "live"
                        ? "bg-[#214B3B] text-[#FFFFFF]"
                        : "text-[#6E7872] hover:text-[#29352E]"
                    )}
                  >
                    {isHi ? "लाइव" : "Live"}
                  </button>
                  {pack.scenarios.length > 1 && (
                    <select
                      id="sample-story-select"
                      value={activeScenarioIdx}
                      onChange={(e) => setActiveScenarioIdx(Number(e.target.value))}
                      aria-label="Choose a sample business story"
                      className="rounded-[6px] border border-[#CFC8B8] bg-[#FFFFFF] px-2 py-1 text-[11.5px] text-[#29352E]"
                    >
                      {pack.scenarios.map((s, i) => (
                        <option key={s.id} value={i}>
                          {s.title}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {activeScenario.steps.map((step, idx) => {
                    const done = completedStepIds.has(step.id);
                    return (
                      <button
                        key={step.id}
                        type="button"
                        disabled={busy}
                        onClick={() => onRunScenarioStep(activeScenario, step)}
                        title={step.userUtterance}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-[6px] border px-2 py-1 text-[11.5px] font-medium whitespace-nowrap transition",
                          done
                            ? "border-[#AABBA8] bg-[#DCE5D9] text-[#214B3B]"
                            : "border-[#CFC8B8] bg-[#FFFFFF] text-[#5B665F] hover:border-[#214B3B]"
                        )}
                      >
                        {done ? (
                          <Check className="h-3 w-3" />
                        ) : (
                          <span className="tabular-nums text-[#6E7872]">{idx + 1}</span>
                        )}
                        <span>{shortStepLabel(step.label, isHi)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Non-blocking Fallback Notice */}
      {fallbackNotice && (
        <div className="shrink-0 border-b border-[#E8C77D] bg-[#FDF3DD] px-4 py-2 text-[12.5px] text-[#6D4908] sm:px-6 lg:px-10">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              {fallbackNotice}
            </span>
            <button
              type="button"
              onClick={onDismissFallback}
              className="rounded p-0.5 hover:bg-[#E8B95F]/30"
              aria-label="Dismiss notice"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Advisor Transcript */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-3xl space-y-3.5">
          {/* Sage Update Banner */}
          {lastProfileUpdate && (
            <div className="animate-reveal rounded-[8px] border border-[#AABBA8] border-l-[4px] border-l-[#214B3B] bg-[#DCE5D9]/65 px-4 py-3 text-[13px]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-[#214B3B]">
                    {isHi ? "✓ सहेजी गई जानकारी:" : "✓ Saved"}{" "}
                    {lastProfileUpdate.added.length + lastProfileUpdate.updated.length}{" "}
                    {isHi
                      ? "विवरण"
                      : `detail${
                          lastProfileUpdate.added.length + lastProfileUpdate.updated.length === 1
                            ? ""
                            : "s"
                        }`}
                    {lastProfileUpdate.conflictsCount > 0 && (
                      <span className="ml-2 text-[#843B21]">
                        {isHi
                          ? `· ${lastProfileUpdate.conflictsCount} असमानता जाँचें`
                          : `· ${lastProfileUpdate.conflictsCount} mismatch to check`}
                      </span>
                    )}
                    {lastProfileUpdate.needsClarificationCount > 0 && (
                      <span className="ml-2 text-[#6D4908]">
                        {isHi
                          ? `· ${lastProfileUpdate.needsClarificationCount} पुष्टि बाकी`
                          : `· ${lastProfileUpdate.needsClarificationCount} to confirm`}
                      </span>
                    )}
                  </p>
                  <ul className="mt-1 space-y-0.5 text-[12.5px] text-[#29352E]">
                    {lastProfileUpdate.added.map((a) => (
                      <li key={`add-${a.fieldId}`}>
                        + <span className="font-medium">{a.label}:</span> {a.value}
                      </li>
                    ))}
                    {lastProfileUpdate.updated.map((u) => (
                      <li key={`upd-${u.fieldId}`}>
                        ↻ <span className="font-medium">{u.label}:</span> {u.before} →{" "}
                        <strong>{u.after}</strong>
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={onDismissProfileUpdate}
                  className="p-0.5 text-[#214B3B] hover:opacity-70"
                  aria-label="Dismiss update summary"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Terracotta Licence Change Banner */}
          {lastDiff && lastDiff.fromPathwayId !== lastDiff.toPathwayId && (
            <div className="animate-reveal rounded-[8px] border-l-[4px] border-l-[#C87958] bg-[#F9ECE5] px-4 py-2.5 text-[13px] text-[#843B21]">
              <p className="font-medium">
                {isHi ? "आपका अनुशंसित लाइसेंस अपडेट हुआ: " : "Your recommended licence updated: "}
                <span>{lastDiff.fromPathwayLabel}</span>
                <ArrowRight className="mx-1.5 inline h-3.5 w-3.5" />
                <strong>{lastDiff.toPathwayLabel}</strong>
              </p>
            </div>
          )}

          {messages.map((m) => {
            const modeInfo = m.mode && m.role !== "user" ? MODE_LABEL[m.mode] : null;
            return (
              <article
                key={m.id}
                className={cn(
                  "rounded-[9px] border px-4 py-3.5 sm:px-5",
                  m.role === "user"
                    ? "ml-4 border-[#E2DDD0] border-l-[3px] border-l-[#E8B95F] bg-[#FDF3DD]/55 sm:ml-14"
                    : m.role === "system"
                    ? "border-[#E8C77D] bg-[#FDF3DD] text-[#6D4908]"
                    : "border-[#E2DDD0] border-l-[4px] border-l-[#214B3B] bg-[#FFFFFF]"
                )}
              >
                <div className="mb-1.5 flex items-center justify-between gap-3">
                  <div className="flex flex-wrap items-baseline gap-2 text-[11.5px]">
                    <span
                      className={cn(
                        "font-semibold",
                        m.role === "user"
                          ? "text-[#6D4908]"
                          : m.role === "system"
                          ? "text-[#843B21]"
                          : "text-[#214B3B]"
                      )}
                    >
                      {m.role === "user"
                        ? m.channel === "voice"
                          ? isHi
                            ? "आप (आवाज़)"
                            : "You (voice)"
                          : m.channel === "document"
                          ? isHi
                            ? "आप (दस्तावेज़)"
                            : "You (document)"
                          : m.isScriptedDemo
                          ? isHi
                            ? "उदाहरण इनपुट"
                            : "Example input"
                          : isHi
                          ? "आप"
                          : "You"
                        : m.role === "system"
                        ? isHi
                          ? "ध्यान दें"
                          : "Heads up"
                        : isHi
                        ? "नियमवाणी सहायक"
                        : "NiyamVani advisor"}
                    </span>
                    {modeInfo && (
                      <span className={cn("font-normal", modeInfo.cls)}>
                        · {lang === "hinglish" ? modeInfo.labelHi : modeInfo.labelEn}
                      </span>
                    )}
                  </div>

                  {m.role === "assistant" && (
                    <button
                      type="button"
                      onClick={() =>
                        onSpeak(
                          lang === "english" && m.contentEnglish ? m.contentEnglish : m.content
                        )
                      }
                      className="rounded p-1 text-[#6E7872] transition hover:text-[#214B3B]"
                      title="Read aloud"
                      aria-label="Read reply aloud"
                    >
                      <Volume2 strokeWidth={1.6} className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <p className="whitespace-pre-line text-[14.5px] leading-[1.6] text-[#29352E]">
                  {(lang === "english" && m.contentEnglish ? m.contentEnglish : m.content).replace(
                    /\*\*/g,
                    ""
                  )}
                </p>

                {m.retryPayload && m.retryPayload.text && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      onSendText(m.retryPayload!.text!, m.retryPayload!.channel ?? "text")
                    }
                    className="mt-2.5 inline-flex items-center gap-1 rounded-[6px] border border-[#CFC8B8] bg-[#FFFFFF] px-2.5 py-1 text-[12px] font-medium text-[#214B3B] hover:bg-[#F6F3EB]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    {isHi ? "फिर कोशिश करें" : "Try again"}
                  </button>
                )}

                {m.factsExtracted && m.factsExtracted.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 border-t border-[#E2DDD0] pt-2.5 text-[12px]">
                    {m.factsExtracted.map((f, idx) => {
                      const def = pack.factFields.find((d) => d.id === f.fieldId);
                      const optLabel =
                        def?.type === "enum" && def.options && typeof f.value === "string"
                          ? (() => {
                              const opt = def.options.find((o) => o.value === f.value);
                              return opt ? (isHi ? opt.hinglishLabel : opt.label) : null;
                            })()
                          : null;
                      const displayVal =
                        optLabel ??
                        (typeof f.value === "boolean" && isHi
                          ? f.value
                            ? "हाँ"
                            : "नहीं"
                          : formatFactValue(f.value, def?.unit));
                      return (
                        <span
                          key={`${f.fieldId}-${idx}`}
                          className={cn(
                            "rounded-[4px] px-2 py-0.5",
                            f.ambiguous
                              ? "bg-[#FDF3DD] text-[#6D4908]"
                              : "bg-[#DCE5D9]/65 text-[#214B3B]"
                          )}
                        >
                          {(isHi ? def?.hinglishLabel : def?.label)?.split("/")[0].trim() ??
                            f.fieldId}
                          : <strong>{displayVal}</strong>
                          {f.ambiguous ? " (?)" : ""}
                        </span>
                      );
                    })}
                  </div>
                )}

                {m.sourceIds && m.sourceIds.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
                    <span className="text-[#6E7872]">
                      {isHi ? "आधार स्रोत:" : "Where this comes from:"}
                    </span>
                    {m.sourceIds.map((sid) => {
                      const src = pack.sources.find((s) => s.id === sid);
                      return (
                        <button
                          key={sid}
                          type="button"
                          onClick={() => onOpenSource(sid)}
                          className="inline-flex items-center gap-1 font-medium text-[#214B3B] underline decoration-[#AABBA8] underline-offset-4 hover:decoration-[#214B3B]"
                        >
                          <BookOpen strokeWidth={1.6} className="h-3 w-3 shrink-0" />
                          <span>{friendlySourceLabel(src?.title ?? sid, sid)}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </article>
            );
          })}

          {busy && (
            <div className="flex items-center gap-2 rounded-[9px] border border-[#E2DDD0] bg-[#FFFFFF] px-4 py-3 text-[13.5px] text-[#5B665F]">
              <Loader2 className="h-4 w-4 animate-spin text-[#214B3B]" />
              {isHi ? "आपकी जानकारी जाँची जा रही है…" : "Checking your details…"}
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* Bottom Composer with clear lower boundary */}
      <div className="shrink-0 border-t-2 border-[#E2DDD0] bg-[#FFFFFF] px-4 pb-2.5 pt-2.5 shadow-[0_-6px_18px_rgba(41,53,46,0.06)] sm:px-6 lg:px-10">
        <div className="mx-auto max-w-3xl">
          {nextQuestion && (
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#E8C77D] bg-[#FDF3DD] px-3 py-1.5">
              <p className="min-w-0 flex-1 text-[12px] font-medium leading-snug text-[#29352E]">
                <span className="mr-1 font-semibold text-[#6D4908]">
                  {lang === "hinglish" ? "अगला सवाल:" : "Next:"}
                </span>
                {lang === "hinglish"
                  ? nextQuestion.questionHinglish
                  : nextQuestion.questionEnglish}
              </p>

              {nextQuestion.type === "boolean" && (
                <div className="flex shrink-0 gap-1.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onSendText(`${nextQuestion.label}: Yes`, "text")}
                    className="rounded-[6px] bg-[#214B3B] px-3 py-1 text-[12px] font-medium text-[#FFFFFF] hover:bg-[#18382C]"
                  >
                    {lang === "hinglish" ? "हाँ" : "Yes"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onSendText(`${nextQuestion.label}: No`, "text")}
                    className="rounded-[6px] border border-[#CFC8B8] bg-[#FFFFFF] px-3 py-1 text-[12px] font-medium text-[#29352E] hover:bg-[#F6F3EB]"
                  >
                    {lang === "hinglish" ? "नहीं" : "No"}
                  </button>
                </div>
              )}

              {nextQuestion.type === "enum" && nextQuestion.options && (
                <div className="flex flex-wrap gap-1.5">
                  {nextQuestion.options.slice(0, 4).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={busy}
                      onClick={() => onSendText(`${nextQuestion.label}: ${opt.label}`, "text")}
                      className="rounded-[6px] border border-[#D8B970] bg-[#FFFFFF] px-2.5 py-0.5 text-[11.5px] text-[#29352E] hover:border-[#214B3B]"
                    >
                      {lang === "hinglish"
                        ? opt.hinglishLabel.split("/")[0].trim()
                        : opt.label.split("/")[0].trim()}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {recordingHint && (
            <p className="mb-2 text-[12px] font-medium text-[#843B21]">{recordingHint}</p>
          )}

          <form
            onSubmit={handleSubmit}
            className="flex min-w-0 items-center gap-1.5 rounded-[9px] border border-[#CFC8B8] bg-[#F6F3EB]/45 p-1.5 transition focus-within:border-[#214B3B] focus-within:bg-[#FFFFFF]"
          >
            <button
              type="button"
              onClick={startRecording}
              disabled={busy}
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-[7px] transition",
                recording
                  ? "animate-mic-ring bg-[#C87958] text-[#FFFFFF]"
                  : "bg-[#DCE5D9] text-[#214B3B] hover:bg-[#c5d4c0]"
              )}
              title={
                recording
                  ? isHi
                    ? "रिकॉर्डिंग रोकें"
                    : "Stop listening"
                  : isHi
                  ? "हिंदी या English में बोलें"
                  : "Speak in Hinglish or English"
              }
              aria-label="Toggle voice recording"
            >
              {recording ? (
                <Square className="h-3.5 w-3.5 fill-current" />
              ) : (
                <Mic strokeWidth={1.7} className="h-4 w-4" />
              )}
            </button>

            <input
              id="help-desk-input"
              name="message"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                lang === "hinglish"
                  ? "अपने व्यवसाय के बारे में बताएँ…"
                  : "Tell us about your food business…"
              }
              className="h-9 min-w-0 flex-1 bg-transparent px-1.5 text-[14px] text-[#29352E] placeholder:text-[#6E7872] focus:outline-none"
            />

            <input
              ref={audioInputRef}
              id="audio-note-upload"
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onSendAudio(f, f.name);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => audioInputRef.current?.click()}
              disabled={busy}
              title={isHi ? "वॉइस रिकॉर्डिंग अपलोड करें" : "Upload a voice recording"}
              aria-label={isHi ? "वॉइस रिकॉर्डिंग अपलोड करें" : "Upload a voice recording"}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[7px] text-[#5B665F] transition hover:bg-[#DCE5D9]/50 hover:text-[#214B3B]"
            >
              <FileAudio strokeWidth={1.6} className="h-4 w-4" />
            </button>

            <input
              ref={docInputRef}
              id="chat-doc-upload"
              type="file"
              accept=".pdf,image/*,.txt,.csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onUploadDoc(f);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => docInputRef.current?.click()}
              disabled={busy}
              title={isHi ? "दस्तावेज़ या फ़ोटो जोड़ें" : "Attach a document or photo"}
              aria-label={isHi ? "दस्तावेज़ या फ़ोटो जोड़ें" : "Attach a document or photo"}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[7px] text-[#5B665F] transition hover:bg-[#DCE5D9]/50 hover:text-[#214B3B]"
            >
              <Paperclip strokeWidth={1.6} className="h-4 w-4" />
            </button>

            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[7px] bg-[#214B3B] text-[#FFFFFF] transition hover:bg-[#18382C] disabled:opacity-35"
              aria-label="Send message"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-1.5 text-center text-[11px] text-[#6E7872]">
            {lang === "hinglish"
              ? "यह केवल मार्गदर्शन है — आधिकारिक लाइसेंस केवल सरकारी प्राधिकरण द्वारा जारी किया जाता है।"
              : "Helpful guidance only — official licences are issued by the government authority."}
          </p>
        </div>
      </div>
    </div>
  );
}

export default IntakeView;
