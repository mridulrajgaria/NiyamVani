"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUp,
  BookOpen,
  Check,
  FileAudio,
  Loader2,
  Mic,
  Paperclip,
  RotateCcw,
  Square,
  Volume2,
  AlertTriangle,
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

const MODE_BADGE: Record<string, { label: string; cls: string }> = {
  gemini: { label: "Live AI", cls: "border-[#CBE0DC] bg-[#EAF4F2] text-[#0F3D3E]" },
  local_fallback: { label: "Offline parser", cls: "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]" },
  scripted_demo: { label: "Scripted demo", cls: "border-[#D8E0F0] bg-[#F1F4FA] text-[#2C4A7C]" },
};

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
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const speechRecRef = useRef<{ stop: () => void } | null>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const activeScenario = pack.scenarios[activeScenarioIdx] ?? pack.scenarios[0];
  const isFreshConversation = messages.length <= 1;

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

    if (geminiConfigured && typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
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
        setRecordingHint("Listening... speak naturally in Hinglish or English, then tap stop.");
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
      setRecordingHint("Mic isn't available in this browser — type below or upload a voice note.");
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
      setRecordingHint("Listening in Hinglish / English...");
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
    <div className="flex h-full min-h-0 flex-col bg-[#F4F6F6]">
      {/* Warm Linen Example Story Bar */}
      {activeScenario && (
        <div className="shrink-0 border-b border-[#E5E2D9] bg-[#FAF8F3] px-4 py-2.5 lg:px-8">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium text-[#6C6A61]">Example story</span>
              <div className="inline-flex rounded border border-[#DFDBD0] bg-white p-0.5 text-[10px] font-medium">
                <button
                  type="button"
                  onClick={() => onChangeDemoMode("scripted")}
                  className={cn(
                    "rounded px-1.5 py-0.5 transition",
                    demoMode === "scripted"
                      ? "bg-[#2C4A7C] text-white"
                      : "text-[#6C6A61] hover:text-[#11181C]"
                  )}
                  title="Runs pre-set sample facts through the real rule engine (clearly badged Scripted demo)"
                >
                  Scripted
                </button>
                <button
                  type="button"
                  onClick={() => onChangeDemoMode("live")}
                  className={cn(
                    "rounded px-1.5 py-0.5 transition",
                    demoMode === "live"
                      ? "bg-[#0F3D3E] text-white"
                      : "text-[#6C6A61] hover:text-[#11181C]"
                  )}
                  title="Sends each sample utterance live to /api/turn and Gemini"
                >
                  Live API
                </button>
              </div>
              {pack.scenarios.length > 1 ? (
                <select
                  value={activeScenarioIdx}
                  onChange={(e) => setActiveScenarioIdx(Number(e.target.value))}
                  className="rounded border border-[#DFDBD0] bg-white px-2 py-0.5 text-[11px] font-medium text-[#11181C] focus:border-[#0F3D3E] focus:outline-none"
                >
                  {pack.scenarios.map((s, i) => (
                    <option key={s.id} value={i}>
                      {s.title}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-[11px] font-medium text-[#11181C]">{activeScenario.title}</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1">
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
                      "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition",
                      done
                        ? "border-[#99CDC4] bg-[#EAF4F2] text-[#0F3D3E]"
                        : "border-[#DFDBD0] bg-white text-[#4B585B] hover:border-[#0F3D3E]/40"
                    )}
                  >
                    {done ? (
                      <Check className="h-3 w-3" />
                    ) : (
                      <span className="font-mono text-[10px] text-[#94A3B8]">{idx + 1}</span>
                    )}
                    <span className="hidden sm:inline">
                      {step.label.replace(/^\d+\.\s*/, "").split("→")[0].trim()}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Non-blocking Gemini Fallback Banner */}
      {fallbackNotice && (
        <div className="shrink-0 border-b border-[#F3DF9F] bg-[#FFFBEB] px-4 py-2 text-[12px] text-[#92400E] lg:px-8">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              {fallbackNotice}
            </span>
            <button
              type="button"
              onClick={onDismissFallback}
              className="rounded p-0.5 hover:bg-[#FEF3C7]"
              aria-label="Dismiss notice"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto px-4 py-6 lg:px-8">
        <div className="mx-auto max-w-3xl space-y-5">
          {/* Warm Human Editorial Welcome Card (shown when starting fresh!) */}
          {isFreshConversation && (
            <div className="overflow-hidden rounded-2xl border border-[#DCE2DF] bg-white shadow-[0_1px_3px_rgba(15,61,62,0.04)]">
              <div className="grid grid-cols-1 md:grid-cols-12">
                <div className="relative h-48 md:col-span-5 md:h-auto">
                  <img
                    src="/images/hero-msme-owner.jpg"
                    alt="Small food business owner preparing packaged snacks in her kitchen"
                    className="h-full w-full object-cover object-center"
                  />
                </div>
                <div className="flex flex-col justify-center p-6 md:col-span-7">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
                    Simple Step-by-Step Guidance
                  </p>
                  <h2 className="mt-1.5 font-serif text-[22px] font-semibold leading-snug tracking-tight text-[#11181C]">
                    {lang === "hinglish"
                      ? "Apne business ke liye sahi license samjhein"
                      : "Find the right license for your business"}
                  </h2>
                  <p className="mt-2 text-[13px] leading-relaxed text-[#526063]">
                    {lang === "hinglish"
                      ? "Hinglish ya English mein apne kaam ke baare mein bolein, documents upload karein, aur bina confusion ke document list aur practice form taiyaar karein."
                      : "Speak or type about your business in plain Hinglish or English, attach supporting papers, and get a clear document checklist and practice form."}
                  </p>
                  {activeScenario?.steps[0] && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onRunScenarioStep(activeScenario, activeScenario.steps[0])}
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#0F3D3E] px-3.5 py-2 text-[12px] font-medium text-white transition hover:bg-[#165253]"
                      >
                        Start with example story
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={startRecording}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD3D1] bg-[#FAF8F3] px-3.5 py-2 text-[12px] font-medium text-[#11181C] transition hover:bg-[#F2EFE7]"
                      >
                        <Mic className="h-3.5 w-3.5 text-[#0F3D3E]" />
                        Speak now
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Subtle Live Business Profile Update Indicator */}
          {lastProfileUpdate && (
            <div className="rounded-lg border border-[#CBE0DC] bg-[#F2FAF7] px-4 py-3 text-[12px]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-[#0F3D3E]">
                    Business Profile Updated —{" "}
                    {lastProfileUpdate.added.length + lastProfileUpdate.updated.length} fact(s)
                    {lastProfileUpdate.conflictsCount > 0 && (
                      <span className="ml-2 text-[#991B1B]">
                        · {lastProfileUpdate.conflictsCount} conflict(s)
                      </span>
                    )}
                    {lastProfileUpdate.needsClarificationCount > 0 && (
                      <span className="ml-2 text-[#92400E]">
                        · {lastProfileUpdate.needsClarificationCount} need clarification
                      </span>
                    )}
                  </p>
                  <ul className="mt-1 space-y-0.5 text-[11.5px] text-[#2B4042]">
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
                  className="rounded p-0.5 text-[#52706B] hover:bg-white/70"
                  aria-label="Dismiss profile update summary"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Subtle pathway update notice — only when the recommended licence actually changes */}
          {lastDiff && lastDiff.fromPathwayId !== lastDiff.toPathwayId && (
            <div className="rounded-lg border border-[#EFE7CE] border-l-[3px] border-l-[#B45309] bg-[#FFFDF5] px-4 py-3 text-[12.5px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium text-[#11181C]">
                  Your recommended license changed:{" "}
                  <span className="text-[#687378]">{lastDiff.fromPathwayLabel}</span>
                  <ArrowRight className="mx-1.5 inline h-3 w-3 text-[#B45309]" />
                  <span>{lastDiff.toPathwayLabel}</span>
                </p>
                <span className="text-[11px] text-[#7A7567]">{lastDiff.triggerSummary}</span>
              </div>
            </div>
          )}

          {messages.map((m) => (
            <article
              key={m.id}
              className={cn(
                "rounded-xl border px-5 py-4 transition",
                m.role === "user"
                  ? "ml-6 border-[#D8E0F0] bg-[#F1F4FA] sm:ml-16"
                  : m.role === "system"
                  ? "border-[#F3DF9F] bg-[#FFFDF2] text-[#78350F]"
                  : "border-[#E2E6E5] border-l-[3px] border-l-[#0F3D3E] bg-white"
              )}
            >
              <div className="mb-1.5 flex items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "text-[11px] font-semibold",
                      m.role === "user" ? "text-[#2C4A7C]" : "text-[#0F3D3E]"
                    )}
                  >
                    {m.role === "user"
                      ? m.channel === "voice"
                        ? "You (voice note)"
                        : m.channel === "document"
                        ? "You (uploaded file)"
                        : m.isScriptedDemo
                        ? "Example input"
                        : "You"
                      : m.role === "system"
                      ? "Notice"
                      : "NiyamVani Guide"}
                  </span>
                  {m.mode && m.role !== "user" && MODE_BADGE[m.mode] && (
                    <span
                      className={cn(
                        "rounded border px-1.5 py-0.5 text-[9.5px] font-medium",
                        MODE_BADGE[m.mode].cls
                      )}
                    >
                      {MODE_BADGE[m.mode].label}
                    </span>
                  )}
                </div>

                {m.role === "assistant" && (
                  <button
                    type="button"
                    onClick={() =>
                      onSpeak(lang === "english" && m.contentEnglish ? m.contentEnglish : m.content)
                    }
                    className="rounded p-1 text-[#8B979B] transition hover:bg-[#EAF4F2] hover:text-[#0F3D3E]"
                    title="Read aloud"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <p className="whitespace-pre-line text-[13.5px] leading-relaxed text-[#1E293B]">
                {(lang === "english" && m.contentEnglish ? m.contentEnglish : m.content).replace(
                  /\*\*/g,
                  ""
                )}
              </p>

              {m.retryPayload && m.retryPayload.text && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onSendText(m.retryPayload!.text!, m.retryPayload!.channel ?? "text")}
                  className="mt-2.5 inline-flex items-center gap-1 rounded border border-[#D4DCD9] bg-white px-2.5 py-1 text-[11px] font-medium text-[#0F3D3E] hover:bg-[#EAF4F2]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Retry
                </button>
              )}

              {/* Plain-English noted details */}
              {m.factsExtracted && m.factsExtracted.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[#EFF2F1] pt-2.5">
                  {m.factsExtracted.map((f, idx) => {
                    const def = pack.factFields.find((d) => d.id === f.fieldId);
                    return (
                      <span
                        key={`${f.fieldId}-${idx}`}
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 text-[11px]",
                          f.ambiguous
                            ? "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]"
                            : "border-[#DCE4E2] bg-[#F7FAF9] text-[#2B4042]"
                        )}
                      >
                        {def?.label.split(" ")[0] ?? f.fieldId}:{" "}
                        <strong className="font-medium">{formatFactValue(f.value, def?.unit)}</strong>
                        {f.ambiguous ? " · needs check" : ""}
                      </span>
                    );
                  })}
                </div>
              )}

              {/* Source links */}
              {m.sourceIds && m.sourceIds.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-[#8B979B]">Based on:</span>
                  {m.sourceIds.map((sid) => {
                    const src = pack.sources.find((s) => s.id === sid);
                    return (
                      <button
                        key={sid}
                        type="button"
                        onClick={() => onOpenSource(sid)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0F3D3E] underline decoration-[#B8CECA] underline-offset-2 transition hover:decoration-[#0F3D3E]"
                      >
                        <BookOpen className="h-3 w-3" />
                        {src ? src.title.split("—")[0].split("(")[0].trim().slice(0, 32) : sid}
                      </button>
                    );
                  })}
                </div>
              )}
            </article>
          ))}

          {busy && (
            <div className="flex items-center gap-2.5 rounded-xl border border-[#E2E6E5] bg-white px-5 py-3.5 text-[12.5px] text-[#4B585B]">
              <Loader2 className="h-4 w-4 animate-spin text-[#0F3D3E]" />
              Reading your details and checking the latest rules...
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* Bottom Voice & File Composer */}
      <div className="shrink-0 border-t border-[#E3E7E6] bg-white px-4 pb-4 pt-3 lg:px-8">
        <div className="mx-auto max-w-3xl">
          {nextQuestion && (
            <div className="mb-2.5 flex items-center justify-between gap-2 text-[12px] text-[#526063]">
              <p className="truncate">
                <span className="font-medium text-[#0F3D3E]">Quick question:</span>{" "}
                {lang === "hinglish"
                  ? nextQuestion.questionHinglish
                  : nextQuestion.questionEnglish}
              </p>
              {nextQuestion.type === "boolean" && (
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => onSendText(`${nextQuestion.label}: Yes`, "text")}
                    className="rounded border border-[#D4DCD9] px-2 py-0.5 text-[11px] font-medium text-[#11181C] hover:bg-[#EAF4F2]"
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendText(`${nextQuestion.label}: No`, "text")}
                    className="rounded border border-[#D4DCD9] px-2 py-0.5 text-[11px] font-medium text-[#11181C] hover:bg-[#F6F7F4]"
                  >
                    No
                  </button>
                </div>
              )}
            </div>
          )}

          {recordingHint && (
            <p className="mb-2 text-[11.5px] font-medium text-[#B91C1C]">
              {recordingHint}
            </p>
          )}

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 rounded-xl border border-[#CBD3D1] bg-white p-1.5 shadow-[0_1px_2px_rgba(15,61,62,0.04)] transition focus-within:border-[#0F3D3E]"
          >
            <button
              type="button"
              onClick={startRecording}
              disabled={busy}
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition",
                recording
                  ? "animate-mic-ring bg-[#B91C1C] text-white"
                  : "bg-[#EAF4F2] text-[#0F3D3E] hover:bg-[#D5EBE6]"
              )}
              title={recording ? "Stop listening" : "Speak in Hinglish or English"}
              aria-label="Toggle voice recording"
            >
              {recording ? (
                <Square className="h-3.5 w-3.5 fill-current" />
              ) : (
                <Mic className="h-4 w-4" />
              )}
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                lang === "hinglish"
                  ? "Apne business ke baare mein likhein ya mic dabayein..."
                  : "Tell us about your food business, city, and yearly sales..."
              }
              className="h-9 flex-1 bg-transparent px-1.5 text-[13px] text-[#11181C] placeholder:text-[#8B979B] focus:outline-none"
            />

            <input
              ref={audioInputRef}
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
              title="Upload a voice recording"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#687378] transition hover:bg-[#F6F7F4] hover:text-[#11181C]"
            >
              <FileAudio className="h-4 w-4" />
            </button>

            <input
              ref={docInputRef}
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
              title="Attach a document or product photo"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#687378] transition hover:bg-[#F6F7F4] hover:text-[#11181C]"
            >
              <Paperclip className="h-4 w-4" />
            </button>

            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0F3D3E] text-white transition hover:bg-[#165253] disabled:opacity-30"
              aria-label="Send message"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-2 text-center text-[10.5px] text-[#8B979B]">
            Guidance only — official licenses and approvals are issued solely by the government authority.
          </p>
        </div>
      </div>
    </div>
  );
}

export default IntakeView;
