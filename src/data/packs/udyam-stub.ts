import type { JourneyPack } from "@/types/pack";

/**
 * Secondary sample JourneyPack proving NiyamVani's engine is 100% config-driven
 * and NOT hard-coded to FSSAI. Drop any organizer-supplied JSON pack in this schema
 * to instantly re-target the entire navigator, rule engine, checklist & mock draft.
 */
export const UDYAM_REFERENCE_PACK: JourneyPack = {
  id: "udyam-msme-ref",
  version: "2026.01.0",
  title: "Udyam MSME Registration Classification (Swap-In Demo Pack)",
  subtitle: "Lightweight reference pack demonstrating instant config-driven journey swapping",
  authority: "Ministry of MSME, Government of India",
  effectiveDate: "2025-04-01",
  lastVerifiedNote:
    "Sample swap-in pack illustrating Micro/Small/Medium enterprise classification checks. Verify latest Gazette notifications before real filings.",
  supportedLanguages: ["Hinglish (hi-IN / en-IN)", "English (en-IN)"],
  disclaimers: [
    "Sample reference pack to demonstrate hot-swappable architecture for organizer-provided packs.",
    "Does not connect to the live udyamregistration.gov.in portal or issue official certificates.",
  ],
  sources: [
    {
      id: "UDYAM_DEF",
      title: "MSME Classification Criteria (Investment & Turnover Composite)",
      citation: "MSMED Act, 2006 (as amended by Union Budget 2025 revised limits)",
      effectiveDate: "2025-04-01",
      url: "https://udyamregistration.gov.in",
      excerpt:
        "Composite classification criteria apply to manufacturing & services: Micro (Inv ≤₹2.5 Cr & Turnover ≤₹10 Cr), Small (Inv ≤₹25 Cr & Turnover ≤₹100 Cr), Medium (Inv ≤₹125 Cr & Turnover ≤₹500 Cr).",
    },
    {
      id: "UDYAM_DOCS",
      title: "Udyam Self-Declaration Requirements",
      citation: "Ministry of MSME Udyam Portal Guide",
      effectiveDate: "2025-04-01",
      url: "https://udyamregistration.gov.in",
      excerpt:
        "Registration is Aadhaar + PAN + GSTIN (if applicable) based self-declaration with no government filing fee.",
    },
  ],
  factFields: [
    {
      id: "business_name",
      label: "Enterprise Name",
      hinglishLabel: "Enterprise ka naam",
      questionHinglish: "Aapke enterprise ka registered naam kya hai?",
      questionEnglish: "What is your enterprise name?",
      type: "string",
      category: "identity",
      priority: 100,
      affectsPathway: false,
      requiredForDraft: true,
      sourceIds: ["UDYAM_DOCS"],
    },
    {
      id: "annual_turnover_inr",
      label: "Annual Turnover",
      hinglishLabel: "Saalana turnover (₹)",
      questionHinglish: "Aapka annual turnover kitna hai?",
      questionEnglish: "What is your annual turnover in INR?",
      type: "number",
      unit: "INR",
      category: "scale",
      priority: 95,
      affectsPathway: true,
      requiredForDraft: true,
      sourceIds: ["UDYAM_DEF"],
    },
    {
      id: "investment_inr",
      label: "Plant & Machinery / Equipment Investment",
      hinglishLabel: "Equipment / Machinery investment (₹)",
      questionHinglish: "Plant, machinery ya equipment mein kitna investment hai?",
      questionEnglish: "What is your investment in plant, machinery, or equipment (INR)?",
      type: "number",
      unit: "INR",
      category: "scale",
      priority: 94,
      affectsPathway: true,
      requiredForDraft: true,
      sourceIds: ["UDYAM_DEF"],
    },
    {
      id: "has_aadhaar",
      label: "Aadhaar Available",
      hinglishLabel: "Applicant Aadhaar ready hai?",
      questionHinglish: "Kya proprietor/authorized signatory ka Aadhaar linked hai?",
      questionEnglish: "Is the applicant's Aadhaar available for OTP verification?",
      type: "boolean",
      category: "compliance",
      priority: 80,
      affectsPathway: false,
      requiredForDraft: true,
      sourceIds: ["UDYAM_DOCS"],
    },
  ],
  pathways: [
    {
      id: "udyam_micro",
      label: "Udyam — Micro Enterprise",
      shortLabel: "Micro",
      formName: "Udyam Self-Declaration (Mock)",
      authority: "Ministry of MSME",
      feeGuide: "₹0 (Free on official portal)",
      validity: "Permanent (updated automatically via ITR/GST)",
      summaryHinglish: "Investment ≤₹2.5 Cr aur Turnover ≤₹10 Cr ke basis par **Micro Enterprise** classification apply hota hai.",
      summaryEnglish: "Qualifies as a **Micro Enterprise** (Investment ≤₹2.5 Cr & Turnover ≤₹10 Cr).",
      accent: "emerald",
      priority: 90,
      trigger: {
        op: "all",
        conditions: [
          { op: "lte", field: "annual_turnover_inr", value: 100_000_000 },
          { op: "lte", field: "investment_inr", value: 25_000_000 },
        ],
      },
      requiredFacts: ["annual_turnover_inr", "investment_inr"],
      sourceIds: ["UDYAM_DEF"],
      draftSections: [
        {
          title: "Udyam Summary (Mock)",
          fields: [
            { key: "business_name", label: "Enterprise Name", factId: "business_name" },
            { key: "annual_turnover_inr", label: "Annual Turnover", factId: "annual_turnover_inr" },
            { key: "investment_inr", label: "Equipment Investment", factId: "investment_inr" },
          ],
        },
      ],
    },
    {
      id: "udyam_small",
      label: "Udyam — Small Enterprise",
      shortLabel: "Small",
      formName: "Udyam Self-Declaration (Mock)",
      authority: "Ministry of MSME",
      feeGuide: "₹0 (Free on official portal)",
      validity: "Permanent",
      summaryHinglish: "Investment ≤₹25 Cr aur Turnover ≤₹100 Cr ke basis par **Small Enterprise** category apply hoti hai.",
      summaryEnglish: "Qualifies as a **Small Enterprise** (Investment ≤₹25 Cr & Turnover ≤₹100 Cr).",
      accent: "amber",
      priority: 80,
      trigger: {
        op: "all",
        conditions: [
          { op: "lte", field: "annual_turnover_inr", value: 1_000_000_000 },
          { op: "lte", field: "investment_inr", value: 250_000_000 },
        ],
      },
      requiredFacts: ["annual_turnover_inr", "investment_inr"],
      sourceIds: ["UDYAM_DEF"],
      draftSections: [
        {
          title: "Udyam Summary (Mock)",
          fields: [
            { key: "business_name", label: "Enterprise Name", factId: "business_name" },
            { key: "annual_turnover_inr", label: "Annual Turnover", factId: "annual_turnover_inr" },
            { key: "investment_inr", label: "Equipment Investment", factId: "investment_inr" },
          ],
        },
      ],
    },
  ],
  requirements: [
    {
      id: "UREQ_AADHAAR",
      code: "UDY-01",
      title: "Aadhaar OTP Prerequisite",
      category: "documentation",
      descriptionHinglish: "Udyam portal par mobile-linked Aadhaar compulsory hai.",
      descriptionEnglish: "Mobile-linked Aadhaar is required for Udyam registration.",
      applicability: { op: "is_known", field: "business_name" },
      satisfaction: { op: "eq", field: "has_aadhaar", value: true },
      blockerIfUnmet: true,
      remediationHinglish: "Aadhaar se mobile number link karwayein.",
      remediationEnglish: "Link applicant mobile number to Aadhaar.",
      sourceIds: ["UDYAM_DOCS"],
    },
  ],
  documents: [
    {
      id: "udoc_aadhaar",
      name: "Aadhaar Card (number only — no physical upload on portal)",
      hinglishName: "Aadhaar Details",
      applicability: { op: "is_known", field: "business_name" },
      maxSizeNote: "Self-declared number + OTP",
      purposeHinglish: "Identity authentication.",
      purposeEnglish: "Identity authentication for Udyam portal.",
      sourceIds: ["UDYAM_DOCS"],
    },
  ],
  escalationRules: [],
  scenarios: [
    {
      id: "udyam_demo",
      title: "Swap-In Check: Micro Enterprise",
      badge: "Config-Driven Proof",
      description: "Shows the exact same rule engine running a completely different regulatory pack.",
      ps3Requirement: "Unseen / swappable journey readiness",
      initialBusinessName: "KisanTech Packaging",
      steps: [
        {
          id: "u1",
          label: "1. Micro Classification",
          tag: "baseline",
          userUtterance:
            "Mera naam KisanTech Packaging hai, equipment investment 40 lakh hai aur turnover 3 crore. Aadhaar ready hai.",
          extractedFacts: {
            business_name: "KisanTech Packaging",
            investment_inr: 4_000_000,
            annual_turnover_inr: 30_000_000,
            has_aadhaar: true,
          },
          assistantNoteHinglish:
            "Swap-in pack live! Same deterministic engine ne aapka enterprise **Micro** classify kar diya (Inv ≤₹2.5 Cr & Turnover ≤₹10 Cr).",
        },
      ],
    },
  ],
};
