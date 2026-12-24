import assert from "node:assert/strict";
import { FSSAI_2026_PACK } from "../src/data/packs/fssai-2026.04";
import { evaluatePack } from "../src/engine/ruleEngine";
import { computeSmartNextQuestion, mergeFactsIntoProfile } from "../src/lib/factPipeline";
import { extractFactsLocally } from "../src/lib/hinglishExtractor";
import { deserializeCaseState, serializeCaseState } from "../src/lib/persistence";
import type { AuditEvent, FactEntry } from "../src/types/pack";

const pack = FSSAI_2026_PACK;

function runTurn(
  state: { facts: Record<string, FactEntry>; audit: AuditEvent[] },
  utterance: string,
  turnLabel: string,
  lastAskedFieldId?: string | null
) {
  const extracted = extractFactsLocally(utterance, pack, { lastAskedFieldId });
  const res = mergeFactsIntoProfile({
    pack,
    existingFacts: state.facts,
    candidates: extracted,
    provenance: "text_turn",
    sourceRef: turnLabel,
  });
  state.facts = res.nextFacts;
  state.audit.push(...res.newEvents);
  return { extracted, res };
}

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`[PASS] ${name}`);
}

console.log("\n=== NiyamVani Conversational Intelligence & Business Profile Regression ===\n");

// 1. EXACT 7-TURN SEQUENCE
const seqState: { facts: Record<string, FactEntry>; audit: AuditEvent[] } = { facts: {}, audit: [] };

test("TURN 1: Separate Owner Name & Business Name (no Legal Entity inference)", () => {
  runTurn(seqState, "My name is Rahul. My business is SwadGhar Homemade Snacks.", "Turn 1");
  assert.equal(seqState.facts.owner_name?.value, "Rahul");
  assert.equal(seqState.facts.business_name?.value, "SwadGhar Homemade Snacks");
  assert.equal(seqState.facts.legal_entity_name, undefined, "Legal entity must NOT be inferred from brand name");
});

test("TURN 2: Activity, City, and State extracted separately without losing Turn 1", () => {
  runTurn(seqState, "I manufacture snacks in Jaipur, Rajasthan.", "Turn 2");
  assert.equal(seqState.facts.kind_of_business?.value, "manufacturer");
  assert.equal(seqState.facts.city_name?.value, "Jaipur");
  assert.equal(seqState.facts.state_name?.value, "Rajasthan");
  assert.equal(seqState.facts.owner_name?.value, "Rahul");
  assert.equal(seqState.facts.business_name?.value, "SwadGhar Homemade Snacks");
});

test("TURN 3: Annual turnover ₹40 lakh stored as 4000000 INR", () => {
  runTurn(seqState, "My annual turnover is ₹40 lakh.", "Turn 3");
  assert.equal(seqState.facts.annual_turnover_inr?.value, 4_000_000);
});

test("TURN 4: Rented premises recorded without overwriting unrelated facts", () => {
  runTurn(seqState, "My premises are rented.", "Turn 4");
  assert.equal(seqState.facts.premises_ownership?.value, "rented");
  assert.equal(seqState.facts.city_name?.value, "Jaipur");
});

test("TURN 5: Explicit import/export negation stored as boolean false", () => {
  runTurn(seqState, "I do not import or export food products.", "Turn 5");
  assert.equal(seqState.facts.import_export?.value, false);
});

test("TURN 6: Explicit turnover correction updates to ₹1.65 Cr & preserves previousValue in audit", () => {
  const { res } = runTurn(seqState, "Actually, my turnover is ₹1.65 crore.", "Turn 6");
  assert.equal(seqState.facts.annual_turnover_inr?.value, 16_500_000);
  assert.equal(seqState.facts.annual_turnover_inr?.previousValue, 4_000_000);
  assert.equal(seqState.facts.annual_turnover_inr?.verificationStatus, "USER_CONFIRMED");
  assert.equal(res.ruleRelevantChanged, true);
  assert.ok(
    seqState.audit.some((e) => e.kind === "fact_changed" && e.before?.includes("40") && e.after?.includes("1.65")),
    "Audit log must preserve previous turnover"
  );
});

test("TURN 7: Landlord NOC negation recorded & ALL 7 turns preserved intact", () => {
  runTurn(seqState, "I don't have the landlord's NOC yet.", "Turn 7");
  assert.equal(seqState.facts.has_premises_noc?.value, false);
  // Final full-profile integrity checks:
  assert.equal(seqState.facts.owner_name?.value, "Rahul");
  assert.equal(seqState.facts.business_name?.value, "SwadGhar Homemade Snacks");
  assert.equal(seqState.facts.legal_entity_name, undefined);
  assert.equal(seqState.facts.kind_of_business?.value, "manufacturer");
  assert.equal(seqState.facts.city_name?.value, "Jaipur");
  assert.equal(seqState.facts.state_name?.value, "Rajasthan");
  assert.equal(seqState.facts.annual_turnover_inr?.value, 16_500_000);
  assert.equal(seqState.facts.premises_ownership?.value, "rented");
  assert.equal(seqState.facts.import_export?.value, false);
  assert.equal(seqState.facts.has_premises_noc?.value, false);
});

// 2. RULE RECALCULATION CHECK (₹40L -> ₹1.65 Cr flips Basic -> State when single-state confirmed)
test("Rule recalculation flips Basic Registration -> State License on turnover jump", () => {
  const base = mergeFactsIntoProfile({
    pack,
    existingFacts: {},
    candidates: [
      { fieldId: "business_name", value: "SwadGhar Homemade Snacks", confidence: 0.95 },
      { fieldId: "kind_of_business", value: "manufacturer", confidence: 0.95 },
      { fieldId: "daily_capacity_kg", value: 50, confidence: 0.95 },
      { fieldId: "annual_turnover_inr", value: 4_000_000, confidence: 0.95 },
      { fieldId: "multi_state_ops", value: false, confidence: 0.95 },
      { fieldId: "interstate_ecommerce", value: false, confidence: 0.95 },
      { fieldId: "import_export", value: false, confidence: 0.95 },
      { fieldId: "central_govt_premises", value: false, confidence: 0.95 },
    ],
    provenance: "text_turn",
    sourceRef: "seed",
  }).nextFacts;

  assert.equal(evaluatePack(pack, base).determinedPathway?.id, "basic_registration");

  const updated = mergeFactsIntoProfile({
    pack,
    existingFacts: base,
    candidates: [{ fieldId: "annual_turnover_inr", value: 16_500_000, confidence: 0.95, isCorrection: true }],
    provenance: "text_turn",
    sourceRef: "correction",
  }).nextFacts;

  assert.equal(evaluatePack(pack, updated).determinedPathway?.id, "state_license");
});

// 3. CONTEXTUAL SHORT FOLLOW-UP ("Not yet" -> has_premises_noc: false)
test("Contextual follow-up 'Not yet.' maps to lastAskedFieldId (has_premises_noc = false)", () => {
  const s: { facts: Record<string, FactEntry>; audit: AuditEvent[] } = { facts: {}, audit: [] };
  runTurn(s, "My business operates from rented premises.", "Turn A");
  assert.equal(s.facts.premises_ownership?.value, "rented");
  runTurn(s, "Not yet.", "Turn B", "has_premises_noc");
  assert.equal(s.facts.has_premises_noc?.value, false);
});

// 4. EMPTY EXTRACTION DOES NOT OVERWRITE
test("Empty/null extraction never overwrites existing confirmed facts", () => {
  const merged = mergeFactsIntoProfile({
    pack,
    existingFacts: seqState.facts,
    candidates: [
      { fieldId: "business_name", value: "", confidence: 1 },
      { fieldId: "owner_name", value: null, confidence: 1 },
      { fieldId: "annual_turnover_inr", value: "", confidence: 1 },
    ],
    provenance: "text_turn",
    sourceRef: "empty",
  });
  assert.equal(merged.nextFacts.business_name?.value, "SwadGhar Homemade Snacks");
  assert.equal(merged.nextFacts.owner_name?.value, "Rahul");
  assert.equal(merged.nextFacts.annual_turnover_inr?.value, 16_500_000);
});

// 5. LOW-CONFIDENCE EXTRACTION FLAGGED NEEDS_CLARIFICATION & HELD FROM ELIGIBILITY
test("Low-confidence extraction sets NEEDS_CLARIFICATION and blocks pathway guess", () => {
  const merged = mergeFactsIntoProfile({
    pack,
    existingFacts: {},
    candidates: [
      { fieldId: "kind_of_business", value: "home_kitchen", confidence: 0.95 },
      { fieldId: "multi_state_ops", value: false, confidence: 0.95 },
      { fieldId: "interstate_ecommerce", value: false, confidence: 0.95 },
      { fieldId: "import_export", value: false, confidence: 0.95 },
      { fieldId: "central_govt_premises", value: false, confidence: 0.95 },
      { fieldId: "annual_turnover_inr", value: 4_000_000, confidence: 0.45 },
    ],
    provenance: "voice_turn",
    sourceRef: "noisy",
  });
  assert.equal(merged.nextFacts.annual_turnover_inr?.verificationStatus, "NEEDS_CLARIFICATION");
  assert.equal(merged.nextFacts.annual_turnover_inr?.needsConfirmation, true);
  assert.equal(evaluatePack(pack, merged.nextFacts).determinedPathway, null);
});

// 6. CONFLICTING DOCUMENT DATA PRESERVES CONFIRMED VALUE
test("Conflicting document value preserves USER_CONFIRMED value and logs CONFLICTED", () => {
  const merged = mergeFactsIntoProfile({
    pack,
    existingFacts: seqState.facts,
    candidates: [{ fieldId: "annual_turnover_inr", value: 9_000_000, confidence: 0.95 }],
    provenance: "document_upload",
    sourceRef: "Old_Sheet.pdf",
  });
  assert.equal(merged.nextFacts.annual_turnover_inr?.value, 16_500_000, "Confirmed value must be preserved");
  assert.equal(merged.nextFacts.annual_turnover_inr?.verificationStatus, "CONFLICTED");
  assert.equal(merged.newConflicts.length, 1);
});

// 7. NEXT QUESTION PRIORITIZATION (Never re-asks answered facts!)
test("Smart next-question prioritizes mandatory eligibility and skips answered fields", () => {
  const q1 = computeSmartNextQuestion(pack, {});
  assert.equal(q1?.id, "kind_of_business");

  const q2 = computeSmartNextQuestion(pack, {
    kind_of_business: {
      fieldId: "kind_of_business",
      value: "manufacturer",
      provenance: "text_turn",
      confidence: 0.95,
      timestamp: new Date().toISOString(),
    },
  });
  assert.equal(q2?.id, "annual_turnover_inr");
});

// 8. PERSISTENCE ROUND-TRIP (No raw docs / API keys)
test("Persistence serialize/deserialize restores full case safely without secrets or raw files", () => {
  const raw = serializeCaseState({
    packId: pack.id,
    lang: "hinglish",
    facts: seqState.facts,
    conflicts: [],
    auditLog: seqState.audit,
    messages: [],
    completedStepIds: ["s1"],
    lastDiff: null,
    uploadedDocMetadata: [
      {
        id: "d1",
        docTypeId: "doc_formulation_sheet",
        verificationStatus: "mapped_unverified",
        fileName: "label.jpg",
        mimeType: "image/jpeg",
        uploadedAt: new Date().toISOString(),
        extractedSummary: "Label summary",
        conflictsDetected: [],
      },
    ],
  });
  assert.ok(!raw.includes("GEMINI_API_KEY"));
  assert.ok(!raw.includes("base64"));
  const restored = deserializeCaseState(raw);
  assert.equal(restored?.facts.owner_name?.value, "Rahul");
  assert.equal(restored?.facts.business_name?.value, "SwadGhar Homemade Snacks");
  assert.equal(restored?.facts.annual_turnover_inr?.value, 16_500_000);
});

console.log(`\nALL ${passed}/${passed} PROFILE REGRESSION TESTS PASSED.\n`);
