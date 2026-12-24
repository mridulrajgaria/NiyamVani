import assert from "node:assert/strict";
import { FSSAI_2026_PACK } from "../src/data/packs/fssai-2026.04";
import {
  buildDecisionPackExport,
  computePathwayDiff,
  evaluatePack,
  sanitizeCitations,
} from "../src/engine/ruleEngine";
import { mergeFactsIntoProfile } from "../src/lib/factPipeline";
import type { FactEntry, FactValue } from "../src/types/pack";

const pack = FSSAI_2026_PACK;

function seed(map: Record<string, FactValue>, provenance: FactEntry["provenance"] = "text_turn"): Record<string, FactEntry> {
  const now = new Date().toISOString();
  const out: Record<string, FactEntry> = {};
  for (const [k, v] of Object.entries(map)) {
    out[k] = {
      fieldId: k,
      value: v,
      provenance,
      confidence: 0.95,
      verificationStatus: provenance === "document_upload" ? "DOCUMENT_SUPPORTED" : "EXTRACTED",
      timestamp: now,
      createdAt: now,
      updatedAt: now,
    };
  }
  return out;
}

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`[PASS] ${name}`);
}

console.log("\n=== NiyamVani Phase 2F Regulatory Intelligence & Evidence Test Suite ===\n");

// 1. Verified official citations
test("1. Verified official citations include F.No., clause, dates & authority tier", () => {
  const amend = pack.sources.find((s) => s.id === "SRC_AMEND_2026");
  assert.ok(amend);
  assert.equal(amend.verificationStatus, "VERIFIED");
  assert.equal(amend.versionStatus, "current");
  assert.equal(amend.documentNumber, "F. No. RCD-01002/1/2021-Regulatory-FSSAI-Part(1)");
  assert.equal(amend.effectiveDate, "2026-04-01");
  assert.ok(pack.sources.some((s) => s.id === "SRC_AYURVEDA_AAHARA_2022"));
  assert.ok(pack.sources.some((s) => s.id === "SRC_NUTRA_2016"));
  assert.ok(pack.sources.some((s) => s.id === "SRC_SCHEDULE_3_FEES"));
  assert.ok(pack.sources.some((s) => s.id === "SRC_CGWA_FSO"));
  assert.ok(pack.sources.some((s) => s.id === "SRC_ONDC_2026"));
});

// 2. Missing & unverified sources
test("2. Portal guidance stays UNVERIFIED & unknown citations are stripped", () => {
  const portal = pack.sources.find((s) => s.id === "SRC_UNIVERSAL_DOCS");
  assert.equal(portal?.authorityTier, "portal_guidance");
  assert.equal(portal?.verificationStatus, "UNVERIFIED");
  const cit = sanitizeCitations(pack, ["SRC_AMEND_2026", "NON_EXISTENT_CLAUSE_42"]);
  assert.deepEqual(cit.valid, ["SRC_AMEND_2026"]);
  assert.deepEqual(cit.stripped, ["NON_EXISTENT_CLAUSE_42"]);
});

// 3. Superseded regulatory provisions
test("3. Superseded ₹12L and ₹20Cr records are explicitly labelled and blocked from active citation", () => {
  const leg12 = pack.sources.find((s) => s.id === "SRC_LEGACY_12L_2011");
  const leg20 = pack.sources.find((s) => s.id === "SRC_LEGACY_20CR_2011");
  assert.equal(leg12?.versionStatus, "superseded");
  assert.equal(leg12?.supersededBy, "SRC_AMEND_2026");
  assert.equal(leg20?.versionStatus, "superseded");
  assert.equal(leg20?.supersededBy, "SRC_AMEND_2026");
  const cit = sanitizeCitations(pack, ["SRC_LEGACY_12L_2011", "SRC_AMEND_2026"]);
  assert.deepEqual(cit.valid, ["SRC_AMEND_2026"]);
  assert.deepEqual(cit.stripped, ["SRC_LEGACY_12L_2011"]);
});

// 4. Conflicting source versions (current overrides superseded)
test("4. Current April 2026 threshold (₹40L → Basic) overrides legacy ₹12L rule", () => {
  const ev = evaluatePack(
    pack,
    seed({
      business_name: "Legacy Check Kitchen",
      kind_of_business: "home_kitchen",
      annual_turnover_inr: 4_000_000,
      multi_state_ops: false,
      import_export: false,
      central_govt_premises: false,
    })
  );
  assert.equal(ev.determinedPathway?.id, "basic_registration");
  assert.ok(ev.pathwayTrace.some((t) => t.pathwayId === "basic_registration" && t.trace.sourceIds.includes("SRC_AMEND_2026")));
});

// 5. Unknown business facts stay unresolved
test("5. Unknown mandatory business facts keep pathway unresolved (never guess)", () => {
  const ev = evaluatePack(pack, seed({ business_name: "Partial Co", annual_turnover_inr: 4_000_000 }));
  assert.equal(ev.determinedPathway, null);
  const basicTrace = ev.pathwayTrace.find((t) => t.pathwayId === "basic_registration");
  assert.ok((basicTrace?.trace.unknownConditions.length ?? 0) > 0);
});

// 6. Manufacturing capacity differences (≤100 kg vs >100 kg)
test("6. Manufacturing capacity >100 kg/day upgrades Basic → State License even below ₹1.5 Cr", () => {
  const smallMfg = evaluatePack(
    pack,
    seed({
      business_name: "Unit A",
      kind_of_business: "manufacturer",
      daily_capacity_kg: 80,
      annual_turnover_inr: 8_000_000,
      multi_state_ops: false,
      import_export: false,
      central_govt_premises: false,
    })
  );
  assert.equal(smallMfg.determinedPathway?.id, "basic_registration");

  const largerMfg = evaluatePack(
    pack,
    seed({
      business_name: "Unit B",
      kind_of_business: "manufacturer",
      daily_capacity_kg: 150,
      annual_turnover_inr: 8_000_000,
      multi_state_ops: false,
      import_export: false,
      central_govt_premises: false,
    })
  );
  assert.equal(largerMfg.determinedPathway?.id, "state_license");
});

// 7. Different business activities (airport kiosk & exporter override turnover)
test("7. Import/export and airport premises trigger Central License regardless of turnover", () => {
  const exporter = evaluatePack(
    pack,
    seed({
      business_name: "Tiny Export",
      kind_of_business: "retailer_wholesaler",
      annual_turnover_inr: 2_000_000,
      import_export: true,
      has_iec_code: false,
      multi_state_ops: false,
      central_govt_premises: false,
    })
  );
  assert.equal(exporter.determinedPathway?.id, "central_license");
  const iecReq = exporter.requirements.find((r) => r.def.code === "FSS-09");
  assert.equal(iecReq?.compliance, "unmet");
  assert.equal(iecReq?.blocker, true);
});

// 8. Document-to-document conflicts (P0 fix!)
test("8. Document-to-document conflict preserves both values, refs, quotes & timestamps", () => {
  const step1 = mergeFactsIntoProfile({
    pack,
    existingFacts: {},
    candidates: [
      {
        fieldId: "annual_turnover_inr",
        value: 16_500_000,
        confidence: 0.94,
        evidenceQuote: "FY26 Projected Turnover: Rs. 1.65 Crore",
      },
    ],
    provenance: "document_upload",
    sourceRef: "FY26_Projection_A.pdf",
  });
  const step2 = mergeFactsIntoProfile({
    pack,
    existingFacts: step1.nextFacts,
    candidates: [
      {
        fieldId: "annual_turnover_inr",
        value: 24_000_000,
        confidence: 0.91,
        evidenceQuote: "Revised Turnover: Rs. 2.40 Crore",
      },
    ],
    provenance: "document_upload",
    sourceRef: "CA_Statement_B.pdf",
  });
  assert.equal(step2.newConflicts.length, 1);
  assert.equal(step2.nextFacts.annual_turnover_inr?.value, 16_500_000, "First doc value must be preserved");
  assert.equal(step2.nextFacts.annual_turnover_inr?.verificationStatus, "CONFLICTED");
  const c = step2.newConflicts[0];
  assert.equal(c.existingSourceRef, "FY26_Projection_A.pdf");
  assert.equal(c.incomingSourceRef, "CA_Statement_B.pdf");
  assert.equal(c.existingValue, 16_500_000);
  assert.equal(c.incomingValue, 24_000_000);
  assert.ok(c.existingQuote && c.incomingQuote && c.existingTimestamp);
});

// 9. Conditional water testing logic (Decision 1)
test("9. Water testing applies conditionally: not automatic for cloud kitchen; pesticide report for packaged water", () => {
  const cloudNoIngredient = evaluatePack(
    pack,
    seed({
      business_name: "Dry Cloud Kitchen",
      kind_of_business: "restaurant_cloud",
      water_used_as_ingredient: false,
      is_packaged_water_or_carbonated: false,
      annual_turnover_inr: 20_000_000,
      multi_state_ops: false,
      import_export: false,
      central_govt_premises: false,
    })
  );
  assert.equal(cloudNoIngredient.requirements.find((r) => r.def.code === "FSS-03")?.status, "inapplicable");

  const packagedWater = evaluatePack(
    pack,
    seed({
      business_name: "AquaPure Bottling",
      kind_of_business: "manufacturer",
      water_used_as_ingredient: true,
      is_packaged_water_or_carbonated: true,
      has_water_test_report: false,
      has_pesticide_residue_report: false,
      annual_turnover_inr: 30_000_000,
      multi_state_ops: false,
      import_export: false,
      central_govt_premises: false,
    })
  );
  assert.equal(packagedWater.requirements.find((r) => r.def.code === "FSS-03")?.status, "applicable");
  assert.equal(packagedWater.requirements.find((r) => r.def.code === "FSS-03B")?.status, "applicable");
  assert.equal(packagedWater.requirements.find((r) => r.def.code === "FSS-03B")?.blocker, true);
});

// 10. Marketplace seller vs Platform operator / ONDC participants (Decision 2)
test("10. Marketplace seller NOT auto-assigned Central License; platform & ONDC apps require Central License", () => {
  const seller = evaluatePack(
    pack,
    seed({
      business_name: "Local Seller",
      kind_of_business: "home_kitchen",
      annual_turnover_inr: 4_000_000,
      ecommerce_role: "marketplace_seller",
      interstate_ecommerce: true,
      multi_state_ops: false,
      import_export: false,
      central_govt_premises: false,
    })
  );
  assert.equal(seller.determinedPathway?.id, "basic_registration");
  assert.ok(seller.escalations.some((e) => e.def.code === "ESC-03" && e.triggered));

  const ondcBuyer = evaluatePack(
    pack,
    seed({
      business_name: "ONDC Buyer Portal",
      kind_of_business: "ecommerce_platform",
      ecommerce_role: "ondc_buyer_app",
      annual_turnover_inr: 5_000_000,
      multi_state_ops: false,
      import_export: false,
      central_govt_premises: false,
    })
  );
  assert.equal(ondcBuyer.determinedPathway?.id, "central_license");

  const ondcSeller = evaluatePack(
    pack,
    seed({
      business_name: "ONDC Seller App",
      kind_of_business: "ecommerce_platform",
      ecommerce_role: "ondc_seller_app",
      annual_turnover_inr: 5_000_000,
      multi_state_ops: false,
      import_export: false,
      central_govt_premises: false,
    })
  );
  assert.equal(ondcSeller.determinedPathway?.id, "central_license");
});

// 11. Historical decision-pack preservation
test("11. Decision pack JSON preserves active source versions AND superseded historical snapshot", () => {
  const facts = seed({
    business_name: "Snapshot Foods",
    kind_of_business: "home_kitchen",
    annual_turnover_inr: 5_000_000,
    multi_state_ops: false,
    import_export: false,
    central_govt_premises: false,
  });
  const ev = evaluatePack(pack, facts);
  const exp = buildDecisionPackExport(pack, facts, ev, [], [], []);
  assert.ok(exp.officialSourcesReferenced.every((s) => s.versionStatus !== "superseded"));
  assert.ok(exp.supersededSourcesSnapshot.some((s) => s.id === "SRC_LEGACY_12L_2011"));
  assert.ok(exp.requirementMatrix.every((r) => Boolean(r.decisionTrace)));
});

// 12. Explainable DecisionTrace completeness
test("12. Every pathway and requirement produces a structured DecisionTrace with facts & sources", () => {
  const ev = evaluatePack(
    pack,
    seed({
      business_name: "Trace Bakery",
      kind_of_business: "restaurant_cloud",
      annual_turnover_inr: 25_000_000,
      multi_state_ops: false,
      import_export: false,
      central_govt_premises: false,
    })
  );
  for (const pt of ev.pathwayTrace) {
    assert.ok(pt.trace.ruleId);
    assert.ok(pt.trace.sourceVersions.length > 0);
    assert.ok(pt.trace.evaluatedFacts.length > 0);
  }
  for (const r of ev.requirements) {
    assert.equal(r.trace.ruleId, r.def.code);
    assert.ok(r.trace.reason.length > 5);
  }
});

// 13. FSMS scope aligned with Form B (Phase 2G.1 P0)
test("13. FSMS (FSS-07 & doc_fsms_plan): inapplicable for Basic marketplace seller, applicable for State/Central", () => {
  const basicSeller = evaluatePack(
    pack,
    seed({
      business_name: "Home Seller",
      kind_of_business: "home_kitchen",
      annual_turnover_inr: 4_500_000,
      ecommerce_role: "marketplace_seller",
      interstate_ecommerce: true,
      multi_state_ops: false,
      import_export: false,
      central_govt_premises: false,
    })
  );
  assert.equal(basicSeller.determinedPathway?.id, "basic_registration");
  assert.equal(basicSeller.requirements.find((r) => r.def.code === "FSS-07")?.status, "inapplicable");
  assert.equal(basicSeller.documents.find((d) => d.def.id === "doc_fsms_plan")?.status, "inapplicable");

  const stateSeller = evaluatePack(
    pack,
    seed({
      business_name: "Growing Seller",
      kind_of_business: "retailer_wholesaler",
      annual_turnover_inr: 24_000_000,
      ecommerce_role: "marketplace_seller",
      interstate_ecommerce: true,
      multi_state_ops: false,
      import_export: false,
      central_govt_premises: false,
    })
  );
  assert.equal(stateSeller.determinedPathway?.id, "state_license");
  assert.equal(stateSeller.requirements.find((r) => r.def.code === "FSS-07")?.status, "applicable");
  assert.equal(stateSeller.documents.find((d) => d.def.id === "doc_fsms_plan")?.status, "applicable");

  const centralPlatform = evaluatePack(
    pack,
    seed({
      business_name: "Platform Op",
      kind_of_business: "ecommerce_platform",
      annual_turnover_inr: 9_000_000,
      ecommerce_role: "ecommerce_platform",
      interstate_ecommerce: true,
      multi_state_ops: false,
      import_export: false,
      central_govt_premises: false,
    })
  );
  assert.equal(centralPlatform.determinedPathway?.id, "central_license");
  assert.equal(centralPlatform.requirements.find((r) => r.def.code === "FSS-07")?.status, "applicable");
  assert.equal(centralPlatform.documents.find((d) => d.def.id === "doc_fsms_plan")?.status, "applicable");

  const unknownRoleSeller = evaluatePack(
    pack,
    seed({
      business_name: "Ambiguous Online Seller",
      kind_of_business: "home_kitchen",
      annual_turnover_inr: 4_500_000,
      interstate_ecommerce: true,
      multi_state_ops: false,
      import_export: false,
      central_govt_premises: false,
    })
  );
  assert.equal(unknownRoleSeller.requirements.find((r) => r.def.code === "FSS-07")?.status, "unresolved");
});

// 14. E-commerce ESC-03 excludes explicit platform/ONDC operators (Phase 2G.1 P0)
test("14. ESC-03 skipped for explicit platform/ONDC operators; preserved for seller & unknown role", () => {
  for (const role of ["ecommerce_platform", "own_ecommerce_platform", "ondc_buyer_app", "ondc_seller_app"]) {
    const ev = evaluatePack(
      pack,
      seed({
        business_name: `Platform ${role}`,
        kind_of_business: "ecommerce_platform",
        annual_turnover_inr: 9_000_000,
        ecommerce_role: role,
        interstate_ecommerce: true,
        multi_state_ops: false,
        import_export: false,
        central_govt_premises: false,
      })
    );
    assert.equal(ev.determinedPathway?.id, "central_license");
    assert.equal(
      ev.escalations.find((e) => e.def.code === "ESC-03")?.triggered,
      false,
      `ESC-03 must NOT fire for explicit platform role ${role}`
    );
  }

  const seller = evaluatePack(
    pack,
    seed({
      business_name: "Marketplace Seller",
      kind_of_business: "home_kitchen",
      annual_turnover_inr: 4_500_000,
      ecommerce_role: "marketplace_seller",
      interstate_ecommerce: true,
      multi_state_ops: false,
      import_export: false,
      central_govt_premises: false,
    })
  );
  assert.equal(seller.escalations.find((e) => e.def.code === "ESC-03")?.triggered, true);

  const unknownRole = evaluatePack(
    pack,
    seed({
      business_name: "Unknown Role Online",
      kind_of_business: "home_kitchen",
      annual_turnover_inr: 4_500_000,
      interstate_ecommerce: true,
      multi_state_ops: false,
      import_export: false,
      central_govt_premises: false,
    })
  );
  assert.equal(unknownRole.escalations.find((e) => e.def.code === "ESC-03")?.triggered, true);
});

// 15. PDW Scheme of Testing source metadata (Phase 2G.1 P1)
test("15. SRC_PDW_SCHEME_2026 carries F.No., effective date 2026-01-01 & PARTIAL status", () => {
  const pdw = pack.sources.find((s) => s.id === "SRC_PDW_SCHEME_2026");
  assert.ok(pdw);
  assert.equal(pdw.documentNumber, "F. No. RCD-15001/19/2025-Regulatory-FSSAI");
  assert.equal(pdw.effectiveDate, "2026-01-01");
  assert.equal(pdw.verificationStatus, "PARTIAL");
  const fss03b = pack.requirements.find((r) => r.code === "FSS-03B");
  assert.ok(fss03b?.sourceIds.includes("SRC_PDW_SCHEME_2026"));
});

// 16. FSS-03 trace — Heritage Pickles (₹18 Cr resolved State License, water ingredient Yes, packaged unknown, report No)
test("16. FSS-03 trace (Heritage Pickles resolved Form B): phase-separated, zero contradictions, preserves provenance", () => {
  const ev = evaluatePack(
    pack,
    seed(
      {
        business_name: "Heritage Pickles",
        kind_of_business: "manufacturer",
        annual_turnover_inr: 180_000_000,
        daily_capacity_kg: 350,
        water_used_as_ingredient: true,
        has_water_test_report: false,
        multi_state_ops: false,
        import_export: false,
        central_govt_premises: false,
      },
      "manual_edit"
    )
  );
  assert.equal(ev.determinedPathway?.id, "state_license");
  const fss03 = ev.requirements.find((r) => r.def.code === "FSS-03")!;
  const docWater = ev.documents.find((d) => d.def.id === "doc_water_report")!;
  assert.equal(fss03.status, "applicable");
  assert.equal(docWater.status, "applicable");
  assert.equal(fss03.compliance, "unmet");
  assert.ok(fss03.trace.phases && fss03.trace.phases.length === 3);
  const [appPh, scopePh, compPh] = fss03.trace.phases;
  assert.equal(appPh.phase, "applicability");
  assert.equal(appPh.result, true);
  assert.equal(appPh.unknownConditions.length, 0);
  assert.equal(scopePh.phase, "conditional_scope");
  assert.equal(scopePh.label, "Licence pathway review");
  assert.equal(scopePh.result, false);
  assert.equal(scopePh.unknownConditions.length, 0);
  assert.equal(compPh.phase, "compliance");
  assert.equal(compPh.result, false);
  assert.ok(
    !fss03.trace.unsatisfiedConditions.some((s) => s.includes("is unanswered")),
    "Known fact must never be labelled 'is unanswered'"
  );
  assert.ok(
    !(
      fss03.trace.unknownConditions.some((s) => s.includes("is_packaged_water_or_carbonated = true")) &&
      fss03.trace.unknownConditions.some((s) => s.includes("is_packaged_water_or_carbonated ≠ true"))
    ),
    "Mutually exclusive unknown conditions must not appear together"
  );
  assert.equal(fss03.trace.unknownConditions.length, 0);
  const waterFact = fss03.trace.evaluatedFacts.find((f) => f.fieldId === "water_used_as_ingredient");
  assert.equal(waterFact?.provenance, "manual_edit");
  assert.equal(waterFact?.verificationStatus, "EXTRACTED");
});

// 17. FSS-03 trace — Form A (₹80L, 80 kg/day) triggers conditional review
test("17. FSS-03 trace (Form A resolved): conditional scope true, resolved_pathway = basic_registration in Met", () => {
  const ev = evaluatePack(
    pack,
    seed({
      business_name: "Tiny Pickles",
      kind_of_business: "manufacturer",
      annual_turnover_inr: 8_000_000,
      daily_capacity_kg: 80,
      multi_state_ops: false,
      import_export: false,
      central_govt_premises: false,
      ecommerce_role: "none",
      water_used_as_ingredient: true,
      is_packaged_water_or_carbonated: false,
      has_water_test_report: false,
    })
  );
  assert.equal(ev.determinedPathway?.id, "basic_registration");
  const fss03 = ev.requirements.find((r) => r.def.code === "FSS-03")!;
  const docWater = ev.documents.find((d) => d.def.id === "doc_water_report")!;
  assert.equal(fss03.status, "conditional");
  assert.equal(docWater.status, "conditional");
  const scopePh = fss03.trace.phases!.find((p) => p.phase === "conditional_scope")!;
  assert.equal(scopePh.result, true);
  assert.ok(scopePh.satisfiedConditions.some((s) => s.includes("resolved_pathway = basic_registration")));
});

// 18. FSS-03 trace — Water ingredient No
test("18. FSS-03 trace (water ingredient No): applicability false, inapplicable, no scope/compliance phases", () => {
  const ev = evaluatePack(
    pack,
    seed({
      business_name: "Dry Roasters",
      kind_of_business: "manufacturer",
      annual_turnover_inr: 180_000_000,
      water_used_as_ingredient: false,
      is_packaged_water_or_carbonated: false,
    })
  );
  const fss03 = ev.requirements.find((r) => r.def.code === "FSS-03")!;
  assert.equal(fss03.status, "inapplicable");
  assert.equal(fss03.trace.phases!.length, 1);
  assert.equal(fss03.trace.phases![0].result, false);
});

// 19. FSS-03 trace — Packaged drinking water explicitly Yes
test("19. FSS-03 trace (packaged water explicitly Yes): unconditional applicable, compliance unmet", () => {
  const ev = evaluatePack(
    pack,
    seed({
      business_name: "PureWater Plant",
      kind_of_business: "manufacturer",
      annual_turnover_inr: 80_000_000,
      is_packaged_water_or_carbonated: true,
      water_used_as_ingredient: false,
      has_water_test_report: false,
    })
  );
  const fss03 = ev.requirements.find((r) => r.def.code === "FSS-03")!;
  assert.equal(fss03.status, "applicable");
  assert.equal(fss03.compliance, "unmet");
  const scopePh = fss03.trace.phases!.find((p) => p.phase === "conditional_scope")!;
  assert.equal(scopePh.result, false);
  assert.ok(scopePh.unsatisfiedConditions.some((s) => s.includes("is_packaged_water_or_carbonated ≠ true")));
});

// 20. FSS-03 trace — Packaged drinking water explicitly No
test("20. FSS-03 trace (packaged water explicitly No): compliance met when water report is Yes", () => {
  const ev = evaluatePack(
    pack,
    seed({
      business_name: "SafeBeverages",
      kind_of_business: "manufacturer",
      annual_turnover_inr: 180_000_000,
      multi_state_ops: false,
      import_export: false,
      central_govt_premises: false,
      is_packaged_water_or_carbonated: false,
      water_used_as_ingredient: true,
      has_water_test_report: true,
    })
  );
  const fss03 = ev.requirements.find((r) => r.def.code === "FSS-03")!;
  assert.equal(fss03.status, "applicable");
  assert.equal(fss03.compliance, "met");
  assert.equal(fss03.trace.phases!.find((p) => p.phase === "compliance")!.result, true);
  assert.equal(fss03.trace.unknownConditions.length, 0);
});

// 21. FSS-03 trace — Missing and unverified/low-confidence fact values
test("21. FSS-03 trace (missing & low-confidence facts): stays Unknown without inventing results", () => {
  const now = new Date().toISOString();
  const facts: Record<string, FactEntry> = {
    business_name: {
      fieldId: "business_name",
      value: "Unverified Kitchen",
      provenance: "text_turn",
      confidence: 0.95,
      verificationStatus: "EXTRACTED",
      timestamp: now,
    },
    kind_of_business: {
      fieldId: "kind_of_business",
      value: "restaurant_cloud",
      provenance: "text_turn",
      confidence: 0.95,
      verificationStatus: "EXTRACTED",
      timestamp: now,
    },
    water_used_as_ingredient: {
      fieldId: "water_used_as_ingredient",
      value: true,
      provenance: "voice_turn",
      confidence: 0.45,
      verificationStatus: "NEEDS_CLARIFICATION",
      needsConfirmation: true,
      timestamp: now,
    },
  };
  const ev = evaluatePack(pack, facts);
  const fss03 = ev.requirements.find((r) => r.def.code === "FSS-03")!;
  assert.equal(fss03.status, "unresolved");
  const appPh = fss03.trace.phases![0];
  assert.equal(appPh.result, "unknown");
  assert.ok(appPh.unknownConditions.length > 0);
  const wFact = fss03.trace.evaluatedFacts.find((f) => f.fieldId === "water_used_as_ingredient");
  assert.equal(wFact?.verificationStatus, "NEEDS_CLARIFICATION");
  assert.equal(wFact?.provenance, "voice_turn");
  const pFact = fss03.trace.evaluatedFacts.find((f) => f.fieldId === "is_packaged_water_or_carbonated");
  assert.equal(pFact?.verificationStatus, "MISSING");
});

// 22. P1 — Suppress false licence-change notifications
test("22. computePathwayDiff returns null for unchanged/unresolved states; emits genuine transitions", () => {
  const empty = {};
  const partial1 = seed({ business_name: "Heritage Pickles", kind_of_business: "manufacturer" });
  const partial2 = seed({
    business_name: "Heritage Pickles",
    kind_of_business: "manufacturer",
    annual_turnover_inr: 180_000_000,
    daily_capacity_kg: 350,
    water_used_as_ingredient: true,
    has_water_test_report: false,
    multi_state_ops: false,
    import_export: false,
  });

  // Initial unresolved -> unresolved (even with new reqs/docs) must be null
  assert.equal(
    computePathwayDiff(pack, empty, partial1, evaluatePack(pack, empty), evaluatePack(pack, partial1), "Init"),
    null
  );
  // Unchanged unresolved -> unresolved must be null
  assert.equal(
    computePathwayDiff(pack, partial1, partial2, evaluatePack(pack, partial1), evaluatePack(pack, partial2), "More"),
    null
  );

  // Unchanged confirmed State Licence -> State Licence (even when new doc/req triggers) must be null
  const state1 = seed({
    business_name: "State Co",
    kind_of_business: "manufacturer",
    annual_turnover_inr: 180_000_000,
    daily_capacity_kg: 350,
    multi_state_ops: false,
    import_export: false,
    central_govt_premises: false,
  });
  const state2 = {
    ...state1,
    ...seed({ premises_ownership: "rented", uses_groundwater: true }),
  };
  assert.equal(evaluatePack(pack, state1).determinedPathway?.id, "state_license");
  assert.equal(evaluatePack(pack, state2).determinedPathway?.id, "state_license");
  assert.equal(
    computePathwayDiff(pack, state1, state2, evaluatePack(pack, state1), evaluatePack(pack, state2), "Premises"),
    null
  );

  // Legitimate transition State Licence -> Central Licence must emit diff
  const central = {
    ...state2,
    ...seed({ annual_turnover_inr: 650_000_000 }),
  };
  const diff = computePathwayDiff(
    pack,
    state2,
    central,
    evaluatePack(pack, state2),
    evaluatePack(pack, central),
    "Turnover jump"
  );
  assert.ok(diff);
  assert.equal(diff.fromPathwayId, "state_license");
  assert.equal(diff.toPathwayId, "central_license");
});

// 23. Stage 2 Form A / Form B alignment — all 9 mandatory scenarios + doc_water_report parity
test("23. FSS-03 & doc_water_report align with resolved Form A/B pathway across all 9 scenarios", () => {
  const cases: Array<{
    name: string;
    facts: Record<string, FactValue>;
    expectedPathway: string | null;
    expectedWaterStatus: "applicable" | "conditional" | "inapplicable" | "unresolved";
  }> = [
    {
      name: "₹80L manufacturer, 80 kg/day (Form A)",
      facts: {
        business_name: "Small Mfg",
        kind_of_business: "manufacturer",
        annual_turnover_inr: 8_000_000,
        daily_capacity_kg: 80,
        multi_state_ops: false,
        import_export: false,
        central_govt_premises: false,
        ecommerce_role: "none",
        water_used_as_ingredient: true,
        is_packaged_water_or_carbonated: false,
        has_water_test_report: false,
      },
      expectedPathway: "basic_registration",
      expectedWaterStatus: "conditional",
    },
    {
      name: "₹80L manufacturer, 350 kg/day (Form B State — capacity)",
      facts: {
        business_name: "Cap Mfg",
        kind_of_business: "manufacturer",
        annual_turnover_inr: 8_000_000,
        daily_capacity_kg: 350,
        multi_state_ops: false,
        import_export: false,
        central_govt_premises: false,
        water_used_as_ingredient: true,
        is_packaged_water_or_carbonated: false,
        has_water_test_report: false,
      },
      expectedPathway: "state_license",
      expectedWaterStatus: "applicable",
    },
    {
      name: "₹80L manufacturer with multi-state ops (Form B Central)",
      facts: {
        business_name: "MultiState Mfg",
        kind_of_business: "manufacturer",
        annual_turnover_inr: 8_000_000,
        daily_capacity_kg: 80,
        multi_state_ops: true,
        import_export: false,
        central_govt_premises: false,
        water_used_as_ingredient: true,
        is_packaged_water_or_carbonated: false,
        has_water_test_report: false,
      },
      expectedPathway: "central_license",
      expectedWaterStatus: "applicable",
    },
    {
      name: "₹80L importer/exporter (Form B Central)",
      facts: {
        business_name: "Exp Mfg",
        kind_of_business: "manufacturer",
        annual_turnover_inr: 8_000_000,
        daily_capacity_kg: 80,
        multi_state_ops: false,
        import_export: true,
        central_govt_premises: false,
        water_used_as_ingredient: true,
        is_packaged_water_or_carbonated: false,
        has_water_test_report: false,
      },
      expectedPathway: "central_license",
      expectedWaterStatus: "applicable",
    },
    {
      name: "₹18 Cr manufacturer, water ingredient Yes (Form B State)",
      facts: {
        business_name: "Med Mfg",
        kind_of_business: "manufacturer",
        annual_turnover_inr: 180_000_000,
        daily_capacity_kg: 350,
        multi_state_ops: false,
        import_export: false,
        central_govt_premises: false,
        water_used_as_ingredient: true,
        is_packaged_water_or_carbonated: false,
        has_water_test_report: false,
      },
      expectedPathway: "state_license",
      expectedWaterStatus: "applicable",
    },
    {
      name: "Restaurant, water ingredient No",
      facts: {
        business_name: "Dry Cafe",
        kind_of_business: "restaurant_cloud",
        annual_turnover_inr: 24_000_000,
        multi_state_ops: false,
        import_export: false,
        central_govt_premises: false,
        water_used_as_ingredient: false,
        is_packaged_water_or_carbonated: false,
      },
      expectedPathway: "state_license",
      expectedWaterStatus: "inapplicable",
    },
    {
      name: "Packaged water explicitly Yes (even if pathway unresolved)",
      facts: {
        business_name: "PDW Plant",
        kind_of_business: "manufacturer",
        annual_turnover_inr: 8_000_000,
        is_packaged_water_or_carbonated: true,
        water_used_as_ingredient: false,
        has_water_test_report: false,
      },
      expectedPathway: null,
      expectedWaterStatus: "applicable",
    },
    {
      name: "Packaged water unknown (Form A)",
      facts: {
        business_name: "Pkg Unknown Form A",
        kind_of_business: "manufacturer",
        annual_turnover_inr: 8_000_000,
        daily_capacity_kg: 80,
        multi_state_ops: false,
        import_export: false,
        central_govt_premises: false,
        ecommerce_role: "none",
        water_used_as_ingredient: true,
        has_water_test_report: false,
      },
      expectedPathway: "basic_registration",
      expectedWaterStatus: "unresolved",
    },
    {
      name: "Unresolved licence pathway (central_govt_premises unanswered)",
      facts: {
        business_name: "Heritage Pickles Unresolved",
        kind_of_business: "manufacturer",
        annual_turnover_inr: 180_000_000,
        daily_capacity_kg: 350,
        multi_state_ops: false,
        import_export: false,
        water_used_as_ingredient: true,
        is_packaged_water_or_carbonated: false,
        has_water_test_report: false,
      },
      expectedPathway: null,
      expectedWaterStatus: "unresolved",
    },
  ];

  for (const tc of cases) {
    const facts = seed(tc.facts);
    const ev = evaluatePack(pack, facts);
    assert.equal(ev.determinedPathway?.id ?? null, tc.expectedPathway, `${tc.name} pathway mismatch`);
    const fss03 = ev.requirements.find((r) => r.def.code === "FSS-03")!;
    const docWater = ev.documents.find((d) => d.def.id === "doc_water_report")!;
    assert.equal(fss03.status, tc.expectedWaterStatus, `${tc.name} FSS-03 status mismatch`);
    assert.equal(docWater.status, fss03.status, `${tc.name} doc_water_report must match FSS-03`);
    assert.ok(!("resolved_pathway" in facts), "Caller facts must never be mutated with resolved_pathway");
  }
});

// 24. DecisionTrace provenance: resolved_pathway must be SYSTEM_DERIVED, never USER_CONFIRMED
test("24. Derived resolved_pathway carries SYSTEM_DERIVED (never USER_CONFIRMED); user facts stay USER_CONFIRMED", () => {
  const now = new Date().toISOString();
  const userFacts: Record<string, FactEntry> = {
    business_name: { fieldId: "business_name", value: "Heritage Pickles", provenance: "manual_edit", confidence: 1, verificationStatus: "USER_CONFIRMED", timestamp: now },
    kind_of_business: { fieldId: "kind_of_business", value: "manufacturer", provenance: "manual_edit", confidence: 1, verificationStatus: "USER_CONFIRMED", timestamp: now },
    annual_turnover_inr: { fieldId: "annual_turnover_inr", value: 180_000_000, provenance: "manual_edit", confidence: 1, verificationStatus: "USER_CONFIRMED", timestamp: now },
    daily_capacity_kg: { fieldId: "daily_capacity_kg", value: 350, provenance: "manual_edit", confidence: 1, verificationStatus: "USER_CONFIRMED", timestamp: now },
    water_used_as_ingredient: { fieldId: "water_used_as_ingredient", value: true, provenance: "manual_edit", confidence: 1, verificationStatus: "USER_CONFIRMED", timestamp: now },
    has_water_test_report: { fieldId: "has_water_test_report", value: false, provenance: "manual_edit", confidence: 1, verificationStatus: "USER_CONFIRMED", timestamp: now },
    multi_state_ops: { fieldId: "multi_state_ops", value: false, provenance: "manual_edit", confidence: 1, verificationStatus: "USER_CONFIRMED", timestamp: now },
    import_export: { fieldId: "import_export", value: false, provenance: "manual_edit", confidence: 1, verificationStatus: "USER_CONFIRMED", timestamp: now },
    central_govt_premises: { fieldId: "central_govt_premises", value: false, provenance: "manual_edit", confidence: 1, verificationStatus: "USER_CONFIRMED", timestamp: now },
  };
  const ev = evaluatePack(pack, userFacts);
  const fss03 = ev.requirements.find((r) => r.def.code === "FSS-03")!;
  const rp = fss03.trace.evaluatedFacts.find((f) => f.fieldId === "resolved_pathway");
  assert.ok(rp);
  assert.equal(rp.value, "state_license");
  assert.equal(rp.provenance, "system_derived");
  assert.equal(rp.verificationStatus, "SYSTEM_DERIVED");
  assert.notEqual(rp.verificationStatus, "USER_CONFIRMED");

  const water = fss03.trace.evaluatedFacts.find((f) => f.fieldId === "water_used_as_ingredient");
  assert.equal(water?.verificationStatus, "USER_CONFIRMED");
  const report = fss03.trace.evaluatedFacts.find((f) => f.fieldId === "has_water_test_report");
  assert.equal(report?.verificationStatus, "USER_CONFIRMED");

  // Provisional Form A (ecommerce_role omitted) stays system_derived + NEEDS_CLARIFICATION
  const provFormA = evaluatePack(
    pack,
    seed({
      business_name: "Provisional Petty",
      kind_of_business: "manufacturer",
      annual_turnover_inr: 8_000_000,
      daily_capacity_kg: 80,
      multi_state_ops: false,
      import_export: false,
      central_govt_premises: false,
      water_used_as_ingredient: true,
      is_packaged_water_or_carbonated: false,
      has_water_test_report: false,
    })
  );
  const provRp = provFormA.requirements
    .find((r) => r.def.code === "FSS-03")!
    .trace.evaluatedFacts.find((f) => f.fieldId === "resolved_pathway");
  assert.equal(provRp?.provenance, "system_derived");
  assert.equal(provRp?.verificationStatus, "NEEDS_CLARIFICATION");
});

console.log(`\nALL ${passed}/${passed} REGULATORY ENGINE TESTS PASSED.\n`);
