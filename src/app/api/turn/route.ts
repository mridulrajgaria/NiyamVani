import { NextResponse } from "next/server";
import { z } from "zod";
import { getPackById, validateCustomPack } from "@/data/packs";
import { sanitizeCitations } from "@/engine/ruleEngine";
import {
  ALLOWED_AUDIO_MIMES,
  MAX_BASE64_LENGTH,
  MAX_CONTEXT_TURNS,
  MAX_REQUEST_BYTES,
  TURN_RATE_LIMIT_MAX,
} from "@/lib/config";
import { runGeminiTurn } from "@/lib/gemini";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import type { FactEntry } from "@/types/pack";

const RequestSchema = z.object({
  packId: z.string().min(1).max(80).default("fssai-fbo-2026"),
  customPack: z.unknown().optional(),
  text: z.string().max(4000).optional(),
  audioBase64: z.string().max(MAX_BASE64_LENGTH).optional(),
  audioMimeType: z.string().max(100).optional(),
  currentFacts: z.record(z.unknown()).default({}),
  recentTurns: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(400),
      })
    )
    .max(MAX_CONTEXT_TURNS)
    .default([]),
  lastAskedFieldId: z.string().max(80).nullable().optional(),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(ip, "turn", TURN_RATE_LIMIT_MAX);
    if (!rl.ok) {
      return NextResponse.json(
        { ok: false, error: `Too many requests. Please wait ${rl.retryAfterSec}s and try again.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const contentLength = Number(req.headers.get("content-length") || "0");
    if (contentLength > MAX_REQUEST_BYTES * 1.4) {
      return NextResponse.json(
        { ok: false, error: "Request payload too large (max 8 MB)." },
        { status: 413 }
      );
    }

    const rawBody = await req.json();
    const parsed = RequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const tooBig = issue?.code === "too_big" && issue.path.includes("audioBase64");
      return NextResponse.json(
        { ok: false, error: tooBig ? "Audio file exceeds 8 MB limit." : `Invalid input: ${issue?.message}` },
        { status: tooBig ? 413 : 400 }
      );
    }

    const body = parsed.data;
    if (body.audioBase64) {
      const mime = (body.audioMimeType || "").split(";")[0].trim().toLowerCase();
      if (!ALLOWED_AUDIO_MIMES.has(mime) && !ALLOWED_AUDIO_MIMES.has((body.audioMimeType || "").toLowerCase())) {
        return NextResponse.json(
          { ok: false, error: `Unsupported audio type "${body.audioMimeType || "unknown"}". Use WAV, MP3, WebM, OGG, or M4A.` },
          { status: 415 }
        );
      }
      if (body.audioBase64.length < 32) {
        return NextResponse.json(
          { ok: false, error: "The audio recording appears empty. Please record again." },
          { status: 400 }
        );
      }
    }

    let pack = getPackById(body.packId);
    if (body.customPack) {
      const checked = validateCustomPack(body.customPack);
      if (!checked.ok) {
        return NextResponse.json({ ok: false, error: checked.error }, { status: 400 });
      }
      pack = checked.pack;
    }

    const currentFacts = body.currentFacts as Record<string, FactEntry>;
    const turnResult = await runGeminiTurn({
      pack,
      text: body.text,
      audioBase64: body.audioBase64,
      audioMimeType: body.audioMimeType,
      currentFacts,
      recentTurns: body.recentTurns,
      lastAskedFieldId: body.lastAskedFieldId ?? null,
    });

    const checkedCitations = sanitizeCitations(pack, turnResult.sourceIds);

    return NextResponse.json({
      ok: true,
      transcript: turnResult.transcript,
      facts: turnResult.facts,
      assistantReplyHinglish: turnResult.assistantReplyHinglish,
      assistantReplyEnglish: turnResult.assistantReplyEnglish,
      sourceIds: checkedCitations.valid,
      strippedCitations: checkedCitations.stripped,
      mode: turnResult.mode,
      latencyMs: turnResult.aiLatencyMs,
      aiLatencyMs: turnResult.aiLatencyMs,
      estimatedCostInr: turnResult.estimatedCostInr,
      warning: turnResult.warning,
    });
  } catch (err) {
    console.error("[/api/turn] unexpected error:", err instanceof Error ? err.name : "error");
    return NextResponse.json(
      { ok: false, error: "Unable to process your message right now. Please try again." },
      { status: 500 }
    );
  }
}
