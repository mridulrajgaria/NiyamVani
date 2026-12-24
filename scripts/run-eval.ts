import fs from "node:fs";
import path from "node:path";
import { FSSAI_2026_PACK } from "../src/data/packs/fssai-2026.04";
import { evaluatePack } from "../src/engine/ruleEngine";
import { LOCAL_EXTRACTION_CASES, runGoldenEvaluation, type EvalSuiteReport } from "../src/lib/evalSuite";
import { isGeminiConfigured, runGeminiTurn } from "../src/lib/gemini";
import type { FactEntry, FactValue } from "../src/types/pack";

// Load .env.local if present for `npm run eval:live`
const envLocalPath = path.join(process.cwd(), ".env.local");
if (fs.existsSync(envLocalPath)) {
  for (const line of fs.readFileSync(envLocalPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
    }
  }
}

const isLive = process.argv.includes("--live");

function printSuite(s: EvalSuiteReport) {
  console.log(`\n${s.title} [${s.status.toUpperCase()}]`);
  console.log(`  Note: ${s.statusNote}`);
  if (s.status === "unavailable") return;
  console.log(
    `  Results: ${s.passed}/${s.total} passed | Failed: ${s.failed} | Accuracy: ${s.accuracyPct}% | Avg Latency: ${s.avgLatencyMs} ms | Est. Cost: ₹${s.estimatedCostInr}`
  );
  for (const c of s.cases) {
    console.log(
      `    ${c.passed ? "[PASS]" : "[FAIL]"} ${c.id} | ${c.title} (${c.latencyMs}ms)` +
        (c.failureReason ? `\n           Reason: ${c.failureReason}` : "")
    );
  }
}

async function main() {
  const report = runGoldenEvaluation();
  console.log(`\n=== NiyamVani Phase 1 Honest Evaluation Report ===`);
  console.log(`Pack: ${report.packId} (v${report.packVersion})`);

  let liveFailed = 0;

  for (const s of report.suites) {
    if (s.id === "live_gemini_extraction" && isLive) {
      if (!isGeminiConfigured()) {
        printSuite({
          ...s,
          statusNote: "GEMINI_API_KEY missing in .env.local — live evaluation could not run.",
        });
        continue;
      }
      console.log(`\n3. Live Gemini Extraction Evaluation [RUNNING — 4 representative cases]`);
      const sample = [
        LOCAL_EXTRACTION_CASES[0],
        LOCAL_EXTRACTION_CASES[2],
        LOCAL_EXTRACTION_CASES[4],
        LOCAL_EXTRACTION_CASES[9],
      ];
      let passed = 0;
      let totalLat = 0;
      let totalCost = 0;
      for (const tc of sample) {
        const seedFacts: Record<string, FactEntry> = {};
        for (const [k, v] of Object.entries(tc.seed as Record<string, FactValue>)) {
          seedFacts[k] = {
            fieldId: k,
            value: v,
            provenance: "profile_seed",
            confidence: 1,
            timestamp: new Date().toISOString(),
          };
        }
        const turn = await runGeminiTurn({
          pack: FSSAI_2026_PACK,
          text: tc.input,
          currentFacts: seedFacts,
        });
        totalLat += turn.aiLatencyMs;
        totalCost += turn.estimatedCostInr;
        const merged = { ...seedFacts };
        for (const f of turn.facts) {
          merged[f.fieldId] = {
            fieldId: f.fieldId,
            value: f.value,
            provenance: "text_turn",
            confidence: f.confidence,
            evidenceQuote: f.evidenceQuote,
            ambiguous: f.ambiguous,
            timestamp: new Date().toISOString(),
          };
        }
        const ev = evaluatePack(FSSAI_2026_PACK, merged);
        const actual = ev.determinedPathway?.id ?? null;
        const esc = ev.escalations.filter((e) => e.triggered).map((e) => e.def.code);
        const ok =
          actual === tc.expectedPathwayId &&
          (!tc.expectedEsc || tc.expectedEsc.every((c) => esc.includes(c)));
        if (ok) passed++;
        else liveFailed++;
        console.log(
          `    ${ok ? "[PASS]" : "[FAIL]"} ${tc.id} | mode=${turn.mode} | ${turn.aiLatencyMs}ms | ₹${turn.estimatedCostInr} | pw=${actual ?? "unresolved"} (expected ${tc.expectedPathwayId})` +
            (turn.warning ? ` | warning=${turn.warning}` : "")
        );
      }
      console.log(
        `  Live Results: ${passed}/${sample.length} passed | Accuracy: ${Math.round(
          (passed / sample.length) * 100
        )}% | Avg Latency: ${Math.round(totalLat / sample.length)} ms | Total Est. Cost: ₹${totalCost.toFixed(4)}`
      );
      continue;
    }
    printSuite(s);
  }

  console.log(`\nKnown Limitations:`);
  for (const lim of report.knownLimitations) {
    console.log(`  - ${lim}`);
  }

  const offlineFailed = report.suites
    .filter((s) => s.status === "executed")
    .reduce((sum, s) => sum + s.failed, 0);

  if (offlineFailed + liveFailed > 0) {
    process.exitCode = 1;
  }
}

main();
