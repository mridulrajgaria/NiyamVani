import { NextResponse } from "next/server";
import { z } from "zod";
import { getPackById, validateCustomPack } from "@/data/packs";
import {
  ALLOWED_DOC_MIMES,
  DOC_RATE_LIMIT_MAX,
  MAX_BASE64_LENGTH,
  MAX_REQUEST_BYTES,
} from "@/lib/config";
import { runGeminiDocumentExtraction } from "@/lib/gemini";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { readJsonWithLimit, verifyFileMagicBytes } from "@/lib/requestGuard";

const DocRequestSchema = z.object({
  packId: z.string().min(1).max(80).default("fssai-fbo-2026"),
  customPack: z.unknown().optional(),
  fileName: z.string().min(1).max(200),
  mimeType: z.string().min(1).max(100).default("application/octet-stream"),
  base64Data: z.string().max(MAX_BASE64_LENGTH).default(""),
  textContent: z.string().max(50_000).optional(),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(ip, "document", DOC_RATE_LIMIT_MAX);
    if (!rl.ok) {
      return NextResponse.json(
        { ok: false, error: `Too many uploads. Please wait ${rl.retryAfterSec}s and try again.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const rawRead = await readJsonWithLimit(req, Math.ceil(MAX_REQUEST_BYTES * 1.4));
    if (!rawRead.ok) {
      return NextResponse.json(
        { ok: false, error: rawRead.error },
        { status: rawRead.status }
      );
    }

    const parsed = DocRequestSchema.safeParse(rawRead.data);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const tooBig = issue?.code === "too_big" && (issue.path.includes("base64Data") || issue.path.includes("textContent"));
      return NextResponse.json(
        { ok: false, error: tooBig ? "Uploaded document exceeds the 8 MB limit." : `Invalid upload request: ${issue?.message}` },
        { status: tooBig ? 413 : 400 }
      );
    }

    const body = parsed.data;
    const cleanMime = body.mimeType.split(";")[0].trim().toLowerCase();
    if (!ALLOWED_DOC_MIMES.has(cleanMime)) {
      return NextResponse.json(
        {
          ok: false,
          error: `Unsupported file type "${cleanMime}". Allowed formats: PDF, JPG, PNG, WebP, TXT, CSV.`,
        },
        { status: 415 }
      );
    }

    const sigErr = verifyFileMagicBytes(body.base64Data, cleanMime);
    if (sigErr) {
      return NextResponse.json({ ok: false, error: sigErr }, { status: 415 });
    }

    let pack = getPackById(body.packId);
    if (body.customPack) {
      const checked = validateCustomPack(body.customPack);
      if (!checked.ok) {
        return NextResponse.json({ ok: false, error: checked.error }, { status: 400 });
      }
      pack = checked.pack;
    }

    const res = await runGeminiDocumentExtraction({
      pack,
      fileName: body.fileName,
      mimeType: cleanMime,
      base64Data: body.base64Data,
      textContent: body.textContent,
    });

    return NextResponse.json({
      ok: true,
      ...res,
      latencyMs: res.aiLatencyMs,
    });
  } catch (err) {
    console.error("[/api/document] unexpected error:", err instanceof Error ? err.name : "error");
    return NextResponse.json(
      { ok: false, error: "Unable to scan this document right now. Please try again." },
      { status: 500 }
    );
  }
}
