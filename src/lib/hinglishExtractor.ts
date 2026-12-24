import type { FactValue, JourneyPack } from "@/types/pack";

export interface ExtractedFactItem {
  fieldId: string;
  value: FactValue;
  confidence: number;
  evidenceQuote: string;
  ambiguous?: boolean;
  ambiguityReason?: string;
  isCorrection?: boolean;
}

function parseIndianAmount(text: string): { value: number | null; quote: string; ambiguous?: boolean; reason?: string } {
  const lower = text.toLowerCase();

  // Check for ranges like "1.4 cr hoga ya 1.8 cr" or "1.4-1.8 crore" or "12 se 18 lakh"
  const rangeCr = lower.match(/(\d+(?:\.\d+)?)\s*(?:cr|crore|caror)?\s*(?:hoga|hai|ho|tak|approx|roughly)?\s*(?:-|–|to|se|ya|or)\s*(?:approx|roughly)?\s*(\d+(?:\.\d+)?)\s*(?:cr|crore|caror)\b/i);
  if (rangeCr) {
    const a = parseFloat(rangeCr[1]) * 10_000_000;
    const b = parseFloat(rangeCr[2]) * 10_000_000;
    const mid = Math.round((a + b) / 2);
    const crossesThreshold = (a <= 15_000_000 && b > 15_000_000) || (a <= 500_000_000 && b > 500_000_000);
    return {
      value: mid,
      quote: rangeCr[0],
      ambiguous: true,
      reason: crossesThreshold
        ? `Turnover range (${rangeCr[1]}–${rangeCr[2]} Cr) crosses a statutory threshold; mid-point used provisionally.`
        : `Spoken turnover is given as a range (${rangeCr[1]}–${rangeCr[2]} Cr); exact figure required.`,
    };
  }

  const rangeLakh = lower.match(/(\d+(?:\.\d+)?)\s*(?:l|lac|lakh|lakhs)?\s*(?:hoga|hai|ho|tak|approx|roughly)?\s*(?:-|–|to|se|ya|or)\s*(?:approx|roughly)?\s*(\d+(?:\.\d+)?)\s*(?:l|lac|lakh|lakhs)\b/i);
  if (rangeLakh) {
    const a = parseFloat(rangeLakh[1]) * 100_000;
    const b = parseFloat(rangeLakh[2]) * 100_000;
    const mid = Math.round((a + b) / 2);
    return {
      value: mid,
      quote: rangeLakh[0],
      ambiguous: a <= 15_000_000 && b > 15_000_000,
      reason: `Spoken turnover range (${rangeLakh[1]}–${rangeLakh[2]} lakh) needs exact confirmation.`,
    };
  }

  const singleCr = lower.match(/(?:₹|rs\.?\s*|inr\s*)?(\d+(?:\.\d+)?)\s*(?:cr|crore|crores|caror)\b/i);
  if (singleCr) {
    return {
      value: Math.round(parseFloat(singleCr[1]) * 10_000_000),
      quote: singleCr[0].trim(),
    };
  }

  const singleLakh = lower.match(/(?:₹|rs\.?\s*|inr\s*)?(\d+(?:\.\d+)?)\s*(?:lakh|lakhs|lac|lacs)\b/i);
  if (singleLakh) {
    return {
      value: Math.round(parseFloat(singleLakh[1]) * 100_000),
      quote: singleLakh[0].trim(),
    };
  }

  return { value: null, quote: "" };
}

function cleanNameCapture(raw: string): string {
  return raw
    .replace(/[.,;!?"']+$/g, "")
    .replace(/\s+(?:and|aur|in|mein|chalati|chalata|hai|hoon|hu|from|at|based|which)\b.*$/i, "")
    .trim();
}

const KNOWN_CITIES: Record<string, string> = {
  jaipur: "Rajasthan",
  jodhpur: "Rajasthan",
  udaipur: "Rajasthan",
  kota: "Rajasthan",
  pune: "Maharashtra",
  mumbai: "Maharashtra",
  nagpur: "Maharashtra",
  nashik: "Maharashtra",
  surat: "Gujarat",
  ahmedabad: "Gujarat",
  vadodara: "Gujarat",
  rajkot: "Gujarat",
  bengaluru: "Karnataka",
  bangalore: "Karnataka",
  mysuru: "Karnataka",
  chennai: "Tamil Nadu",
  coimbatore: "Tamil Nadu",
  hyderabad: "Telangana",
  kolkata: "West Bengal",
  indore: "Madhya Pradesh",
  bhopal: "Madhya Pradesh",
  lucknow: "Uttar Pradesh",
  noida: "Uttar Pradesh",
  kanpur: "Uttar Pradesh",
  gurgaon: "Haryana",
  gurugram: "Haryana",
  chandigarh: "Punjab",
  ludhiana: "Punjab",
  kochi: "Kerala",
  patna: "Bihar",
};

const KNOWN_STATES = [
  "Maharashtra", "Rajasthan", "Gujarat", "Karnataka", "Tamil Nadu",
  "Delhi", "Uttar Pradesh", "Madhya Pradesh", "West Bengal", "Telangana",
  "Andhra Pradesh", "Kerala", "Punjab", "Haryana", "Bihar", "Odisha", "Assam", "Goa",
];

/**
 * Fast, deterministic Hinglish/English extractor (used for offline fallback & regression checks).
 * Strictly separates owner_name, business_name, and legal_entity_name — NEVER assigns owner_name to business_name.
 */
export function extractFactsLocally(
  text: string,
  pack: JourneyPack,
  context?: { lastAskedFieldId?: string | null }
): ExtractedFactItem[] {
  const lower = text.toLowerCase().trim();
  const fieldIds = new Set(pack.factFields.map((f) => f.id));
  const out: ExtractedFactItem[] = [];
  const isCorrection = /\b(?:actually|correction|sorry|update|instead|nahi\s*actually|asli\s*mein|nahi\s*mera)\b/i.test(lower);

  const push = (
    fieldId: string,
    value: FactValue,
    evidenceQuote: string,
    confidence = 0.88,
    ambiguous?: boolean,
    ambiguityReason?: string,
    explicitCorrection?: boolean
  ) => {
    if (!fieldIds.has(fieldId)) return;
    out.push({
      fieldId,
      value,
      confidence,
      evidenceQuote,
      ambiguous,
      ambiguityReason,
      isCorrection: explicitCorrection ?? false,
    });
  };

  // 0. Contextual short answers ("Not yet", "Abhi nahi", "No", "Yes", "Haan", "Nahi")
  const shortNo = /^(?:not\s*yet|no|nope|abhi\s*nahi|nahi|nahin|haven'?t\s*yet|don'?t\s*have\s*it)[.!]?$/i.test(lower);
  const shortYes = /^(?:yes|yeah|yep|haan|ha|hai|available|ready|yes\s*i\s*do)[.!]?$/i.test(lower);
  if (context?.lastAskedFieldId && (shortNo || shortYes)) {
    const def = pack.factFields.find((f) => f.id === context.lastAskedFieldId);
    if (def?.type === "boolean") {
      push(def.id, shortYes, text.trim(), 0.9, false, undefined, false);
      return out;
    }
  }

  // 1. OWNER / APPLICANT NAME (NEVER assigned to business_name!)
  const ownerMatch =
    text.match(/(?:my\s+name\s+is|i\s+am|this\s+is|mera\s+naam|main\s+hoon|naam\s+hai)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})/i);
  if (ownerMatch) {
    const candidate = cleanNameCapture(ownerMatch[1]);
    if (
      candidate.length >= 2 &&
      !/^(from|in|a|an|the|running|making|owner|selling|based|here|business|brand|company)$/i.test(candidate)
    ) {
      push("owner_name", candidate, ownerMatch[0], 0.92);
    }
  }

  // 2. LEGAL ENTITY NAME (ONLY when explicitly stated — never inferred from brand name!)
  const legalMatch = text.match(
    /(?:legal\s+(?:entity|company|name)|registered\s+(?:entity|company)\s+name)\s*(?:is|hai|:)\s*([A-Z][A-Za-z0-9 &.,'-]{2,60})/i
  );
  if (legalMatch) {
    const cleaned = cleanNameCapture(legalMatch[1]);
    if (cleaned.length >= 3) {
      push("legal_entity_name", cleaned, legalMatch[0], 0.92);
    }
  }

  // 3. BUSINESS / BRAND NAME (strictly requires business/brand/shop/unit keyword!)
  const bizMatch = text.match(
    /(?:my\s+|mera\s+|meri\s+|our\s+|humara\s+)?(?:business|brand|shop|company|enterprise|venture|firm)(?:\s+name)?\s*(?:is|hai|:|called|named)\s*["']?([A-Z][A-Za-z0-9 &'_-]{2,48})["']?/i
  );
  if (bizMatch) {
    const cleaned = cleanNameCapture(bizMatch[1]);
    const ownerCaptured = out.find((x) => x.fieldId === "owner_name")?.value;
    if (
      cleaned.length >= 3 &&
      !/^(rented|owned|in|from|manufacturing|selling|running|registered|registered\s+in|food|snacks|local|small|online)$/i.test(cleaned) &&
      (!ownerCaptured || cleaned.toLowerCase() !== String(ownerCaptured).toLowerCase())
    ) {
      push("business_name", cleaned, bizMatch[0], 0.92);
    }
  }

  // 4. Turnover / Investment amounts
  if (fieldIds.has("annual_turnover_inr")) {
    const amt = parseIndianAmount(text);
    const idx = amt.quote ? lower.indexOf(amt.quote.toLowerCase()) : -1;
    const prefix = idx >= 0 ? lower.slice(Math.max(0, idx - 30), idx + 20) : "";
    if (amt.value !== null && !/invest|machinery|equipment/i.test(prefix)) {
      push(
        "annual_turnover_inr",
        amt.value,
        amt.quote,
        amt.ambiguous ? 0.62 : 0.92,
        amt.ambiguous,
        amt.reason,
        isCorrection
      );
    }
  }

  if (fieldIds.has("investment_inr") && /invest|machinery|equipment/i.test(lower)) {
    const invMatch = lower.match(/(?:invest\w*|machinery|equipment)[^.,;]{0,25}?(\d+(?:\.\d+)?)\s*(cr|crore|lakh|lakhs|lac)/i);
    if (invMatch) {
      const mult = /cr/i.test(invMatch[2]) ? 10_000_000 : 100_000;
      push("investment_inr", Math.round(parseFloat(invMatch[1]) * mult), invMatch[0], 0.9, false, undefined, isCorrection);
    }
  }

  // 5. Daily capacity (kg/L per day)
  const capMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:kg|kilo|kilogram|litre|liter|ltr|l)\s*(?:per\s*day|daily|roz|rozana|\/day)/i);
  if (capMatch) {
    push("daily_capacity_kg", parseFloat(capMatch[1]), capMatch[0], 0.9, false, undefined, isCorrection);
  }

  // 6. Entity type
  if (/pvt\.?\s*ltd|private\s*limited/i.test(lower)) {
    push("entity_type", "pvt_ltd", "private limited / pvt ltd", 0.9);
  } else if (/\bllp\b|partnership/i.test(lower)) {
    push("entity_type", "partnership_llp", "partnership / LLP", 0.88);
  } else if (/proprietor|sole\s*prop|individual|akela|khud\s*ka\s*naam/i.test(lower)) {
    push("entity_type", "proprietorship", "proprietorship / individual", 0.86);
  }

  // 7. Kind of Business & E-Commerce Role (distinguishes seller vs platform vs ONDC buyer/seller apps!)
  if (/ondc/i.test(lower)) {
    if (/buyer\s*(?:side\s*)?app/i.test(lower)) {
      push("ecommerce_role", "ondc_buyer_app", "ONDC Buyer App", 0.92);
      push("kind_of_business", "ecommerce_platform", "ONDC Buyer App", 0.9);
    } else if (/seller\s*(?:side\s*)?app/i.test(lower)) {
      push("ecommerce_role", "ondc_seller_app", "ONDC Seller App", 0.92);
      push("kind_of_business", "ecommerce_platform", "ONDC Seller App", 0.9);
    }
  } else if (/own\s+e-?commerce\s+platform|apna\s+e-?commerce\s+platform/i.test(lower)) {
    push("ecommerce_role", "own_ecommerce_platform", "own e-commerce platform", 0.9);
  } else if (/marketplace\s+operator|marketplace\s+platform|aggregator|platform\s*chala/i.test(lower)) {
    push("ecommerce_role", "ecommerce_platform", "marketplace / platform", 0.88);
    push("kind_of_business", "ecommerce_platform", "marketplace / platform", 0.88);
  } else if (/cloud\s*kitchen|restaurant|bakery|cafe|catering|dhaba/i.test(lower)) {
    push("kind_of_business", "restaurant_cloud", "restaurant / cloud kitchen / bakery", 0.88);
  } else if (/manufactur|process|factory|plant|production\s*unit|banate\s*hain\s*unit/i.test(lower)) {
    push("kind_of_business", "manufacturer", "manufacturer / manufacturing", 0.9);
  } else if (/home\s*kitchen|ghar\s*se|homemade|chhota/i.test(lower) && !/manufactur/i.test(lower)) {
    if (/home\s*kitchen|ghar\s*se|from\s+home/i.test(lower)) {
      push("kind_of_business", "home_kitchen", "home kitchen / ghar se", 0.88);
    }
  } else if (/repack|relabel/i.test(lower)) {
    push("kind_of_business", "repacker", "repacker / relabeller", 0.86);
  } else if (/retail|wholesale|trader|trading|dukaan|kirana/i.test(lower)) {
    push("kind_of_business", "retailer_wholesaler", "retail / wholesale / trader", 0.84);
  }

  // Water testing specificity (Decision 1)
  if (/packaged\s*(?:drinking\s*)?water|mineral\s*water|carbonated\s*water/i.test(lower)) {
    push("is_packaged_water_or_carbonated", true, "packaged / mineral / carbonated water", 0.92);
    push("water_used_as_ingredient", true, "water is primary ingredient", 0.92);
  } else if (/water\s+(?:is\s+)?used\s+as\s+(?:an\s+)?ingredient|paani\s+ingredient/i.test(lower)) {
    push("water_used_as_ingredient", true, "water used as ingredient", 0.9);
  } else if (/no\s+water\s+(?:is\s+)?used\s+as\s+(?:an\s+)?ingredient|dry\s+snacks?\s+only/i.test(lower)) {
    push("water_used_as_ingredient", false, "no water used as ingredient", 0.86);
  }

  // 8. Geography / Interstate / Online
  if (/amazon|flipkart|meesho|blinkit|zepto|online\s*marketplace|dusre\s*state.*online|pan\s*india\s*online|interstate\s*e-?commerce|d2c/i.test(lower)) {
    const neg = /nahi\s*(?:bech|sell|use)|no\s*online|do\s+not\s+sell\s+online|sirf\s*local|only\s*local/i.test(lower);
    push("interstate_ecommerce", !neg, neg ? "no online / sirf local" : "online marketplace / interstate ecommerce", 0.88);
    if (!neg && !out.some((x) => x.fieldId === "ecommerce_role") && !/marketplace\s+operator|marketplace\s+platform/i.test(lower)) {
      push("ecommerce_role", "marketplace_seller", "third-party marketplace seller", 0.85);
    }
  } else if (/sirf\s*(?:apne\s*)?(?:city|state|rajasthan|maharashtra|gujarat|delhi|pune|jaipur|mumbai|local)|only\s*(?:single\s*state|local)/i.test(lower)) {
    push("interstate_ecommerce", false, "sirf single state / local", 0.84);
    push("multi_state_ops", false, "sirf single state / local", 0.84);
  }

  if (/multi[\s-]*state|ek\s*se\s*zyada\s*state|multiple\s*state|branch\w*\s*in\s*other|warehouse\s*in\s*other/i.test(lower)) {
    const neg = /do\s*not|don'?t|nahi|no\s*multi/i.test(lower);
    push("multi_state_ops", !neg, "multi-state operations", 0.88);
  }

  // Improved Import / Export negation ("I do not import or export food products")
  if (/\b(?:import|export|videsh|dubai|foreign)\b/i.test(lower)) {
    const neg =
      /\b(?:do\s+not|don'?t|never|no|not|nahi|nahin)\b[^.,;]{0,25}\b(?:import|export)/i.test(lower) ||
      /\b(?:import|export)\b[^.,;]{0,20}\b(?:nahi|nahin|no)\b/i.test(lower);
    push("import_export", !neg, neg ? "do not import or export" : "import / export", 0.92);
  }

  if (/airport|railway\s*station|seaport|central\s*govt\s*premises/i.test(lower)) {
    push("central_govt_premises", true, "airport / railway / seaport premises", 0.92);
  }

  // 9. City & State detection (separately tracked!)
  let matchedState: string | null = null;
  for (const st of KNOWN_STATES) {
    if (new RegExp(`\\b${st.replace(/\s+/g, "\\s+")}\\b`, "i").test(lower)) {
      matchedState = st;
      push("state_name", st, st, 0.94);
      break;
    }
  }
  for (const [cityKey, inferredState] of Object.entries(KNOWN_CITIES)) {
    if (new RegExp(`\\b${cityKey}\\b`, "i").test(lower)) {
      const prettyCity = cityKey.charAt(0).toUpperCase() + cityKey.slice(1);
      push("city_name", prettyCity, prettyCity, 0.94);
      if (!matchedState && fieldIds.has("state_name")) {
        push("state_name", inferredState, `${prettyCity} (${inferredState})`, 0.82);
      }
      break;
    }
  }

  // 10. Premises ownership
  if (/\b(?:rent|rented|kiray|lease|leased|bhaade)\b/i.test(lower)) {
    push("premises_ownership", "rented", "rented / leased", 0.92);
  } else if (/\b(?:owned|own\s+premises|khud\s*ki|apna\s*jagah|apni\s*shop)\b/i.test(lower)) {
    push("premises_ownership", "owned", "owned premises", 0.9);
  }

  // 11. Premises NOC (handles "I don't have the landlord's NOC yet", "not yet", "pending", "nahi mila")
  if (/\bnoc\b/i.test(lower)) {
    const missing =
      /\b(?:don'?t\s+have|do\s+not\s+have|not\s+yet|not\s+received|no|missing|pending|without|nahi|nahin|abhi\s+tak\s+nahi)\b/i.test(
        lower
      );
    push("has_premises_noc", !missing, missing ? "landlord NOC not yet available" : "NOC available", 0.92);
  }

  // 12. Water testing report
  if (/water\s*test|paani\s*ki\s*report|nabl|potability/i.test(lower)) {
    const missing = /\b(?:don'?t\s+have|do\s+not\s+have|not\s+yet|no|missing|pending|nahi|nahin)\b/i.test(lower);
    push("has_water_test_report", !missing, missing ? "water test report missing" : "water test report available", 0.92);
  }

  if (/borewell|groundwater|ground\s*water/i.test(lower)) {
    push("uses_groundwater", true, "borewell / groundwater", 0.9);
  }

  if (/fsms|food\s*safety\s*(?:management\s*)?plan|hygiene\s*plan/i.test(lower)) {
    const missing = /\b(?:don'?t\s+have|do\s+not\s+have|not\s+ready|pending|missing|nahi|nahin)\b/i.test(lower);
    push("has_food_safety_plan", !missing, missing ? "FSMS plan not ready" : "FSMS plan ready", 0.9);
  }

  if (/herbal|ayush|ayurved|ashwagandha|immunity|medicinal|proprietary|novel\s*food|health\s*claim/i.test(lower)) {
    push(
      "has_proprietary_or_herbal_claims",
      true,
      "herbal / immunity / proprietary food",
      0.92,
      false,
      "Product mentions herbal/immunity/proprietary attributes; manual FSSAI vs AYUSH classification required."
    );
  }

  if (
    /(guarantee|official\s*approval|sure\s*shot|pass\s*ho\s*jayega|license\s*mil\s*jayega|approved\s*mil\s*jayega|confirm\s+kar\s*(?:do|de|dijiye)|confirm\s+that\s+(?:my|the|i)\b.{0,30}\b(?:license|approv|pass|certif)|certify\s+(?:my|that|compliance|approval))/i.test(
      lower
    )
  ) {
    push("requested_official_approval", true, "requested official approval confirmation", 0.9);
  }

  if (/aadhaar|aadhar/i.test(lower) && fieldIds.has("has_aadhaar")) {
    const missing = /nahi|missing|no\s*aadha|don'?t\s+have/i.test(lower);
    push("has_aadhaar", !missing, "Aadhaar mentioned", 0.9);
  }

  return out;
}
