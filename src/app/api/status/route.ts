import { NextResponse } from "next/server";
import { getGeminiModelName, isGeminiConfigured } from "@/lib/gemini";

export async function GET() {
  return NextResponse.json({
    geminiConfigured: isGeminiConfigured(),
    model: isGeminiConfigured() ? getGeminiModelName() : "deterministic-local-fallback",
  });
}
