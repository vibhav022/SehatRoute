export type NppaStatus =
  | 'within_cap'
  | 'exceeds_excl_gst_check_invoice'
  | 'ambiguous_variant'
  | 'no_match';

export interface NppaCheckResult {
  status: NppaStatus;
  matchedCategory: 'coronary_stent' | 'knee_implant' | null;
  matchedVariant: string | null;
  ceilingPerUnitInr: number | null;
  ceilingRangeText: string | null;
  billedPerUnitInr: number;
  quantity: number;
  deltaPerUnitInr: number | null;
  orderReference: string | null;
  gstNote: string | null;
  advice: string | null;
}

const STENT_ORDER_REF =
  'NPPA Order S.O. 1587(E) dated 25 March 2026 (effective 1 April 2026, WPI +0.64956%, excl. GST)';

const KNEE_ORDER_REF =
  'NPPA Order S.O. 2668(E) extended by S.O. 6222(E) dated 13 November 2026 (valid until 15 January 2027, excl. GST)';

const GST_NOTE =
  'Compare pre-GST unit rate; GST may be added only if actually paid/payable to government. Verify GST + Brand/Model/Batch sticker & manufacturer invoice.';

interface KneeComponentCap {
  label: string;
  ceilingInr: number;
  keywords: string[];
}

const KNEE_COMPONENTS: KneeComponentCap[] = [
  {
    label: 'Primary Femoral Titanium/OxZr coated',
    ceilingInr: 51562.94,
    keywords: ['femoral', 'titanium', 'oxzr'],
  },
  {
    label: 'Primary Femoral Hi-Flex',
    ceilingInr: 34419.66,
    keywords: ['femoral', 'hi-flex', 'hiflex'],
  },
  {
    label: 'Primary Femoral CoCr alloy',
    ceilingInr: 32063.79,
    keywords: ['femoral', 'cocr', 'cobalt'],
  },
  {
    label: 'Primary Tibial tray Titanium/OxZr coated',
    ceilingInr: 32316.68,
    keywords: ['tibial', 'titanium', 'oxzr'],
  },
  {
    label: 'Primary Tibial tray CoCr alloy',
    ceilingInr: 22613.69,
    keywords: ['tibial', 'cocr', 'cobalt'],
  },
  {
    label: 'Primary Articulating Insert',
    ceilingInr: 12711.05,
    keywords: ['articulating insert', 'poly insert'],
  },
  {
    label: 'Primary/Revision Patella',
    ceilingInr: 5443.79,
    keywords: ['patella'],
  },
  {
    label: 'Primary Combined Tibial+Insert (Polyethylene)',
    ceilingInr: 17249.76,
    keywords: ['combined tibial', 'polyethylene'],
  },
  {
    label: 'Primary Combined Tibial+Insert (Metallic+Poly)',
    ceilingInr: 35332.73,
    keywords: ['combined tibial', 'metallic'],
  },
  {
    label: 'Revision Femoral (any material)',
    ceilingInr: 83546.87,
    keywords: ['revision', 'femoral'],
  },
  {
    label: 'Revision Tibial tray (any material)',
    ceilingInr: 41553.82,
    keywords: ['revision', 'tibial'],
  },
  {
    label: 'Revision Articulating Insert (any material)',
    ceilingInr: 21122.97,
    keywords: ['revision', 'insert'],
  },
];

export function checkNppaCeiling(
  description: string,
  unitAmountInr: number,
  quantity = 1
): NppaCheckResult {
  const lower = description.toLowerCase();
  const qty = Math.max(1, quantity);

  // 1. Coronary Stents
  const isBms = ['bare metal stent', 'bms', 'bare-metal'].some((k) => lower.includes(k));
  const isDes = [
    'drug eluting stent',
    'des',
    'bvs',
    'bioresorbable',
    'biodegradable stent',
    'coronary stent',
  ].some((k) => lower.includes(k));

  if (isBms || isDes) {
    const ceiling = isBms ? 10762.15 : 39186.03;
    const variant = isBms ? 'Bare Metal Stent (BMS)' : 'Drug Eluting Stent (DES / BVS)';
    const delta = Math.round((unitAmountInr - ceiling) * 100) / 100;
    const exceeds = unitAmountInr > ceiling;

    return {
      status: exceeds ? 'exceeds_excl_gst_check_invoice' : 'within_cap',
      matchedCategory: 'coronary_stent',
      matchedVariant: variant,
      ceilingPerUnitInr: ceiling,
      ceilingRangeText: `₹${ceiling.toLocaleString('en-IN')} / unit (excl. GST)`,
      billedPerUnitInr: unitAmountInr,
      quantity: qty,
      deltaPerUnitInr: delta,
      orderReference: STENT_ORDER_REF,
      gstNote: GST_NOTE,
      advice: exceeds
        ? `Verify GST + Brand/Model/Batch sticker & manufacturer invoice. Pre-GST NPPA ceiling is ₹${ceiling.toLocaleString('en-IN')}/unit.`
        : `Within NPPA pre-GST ceiling of ₹${ceiling.toLocaleString('en-IN')}/unit.`,
    };
  }

  // 2. Orthopaedic Knee Implants
  const isKnee =
    lower.includes('knee implant') ||
    lower.includes('knee prosthesis') ||
    lower.includes('tkr implant') ||
    (lower.includes('patella') && lower.includes('implant')) ||
    (lower.includes('femoral') && (lower.includes('knee') || lower.includes('cocr') || lower.includes('titanium') || lower.includes('hi-flex'))) ||
    (lower.includes('tibial') && (lower.includes('tray') || lower.includes('insert')));

  if (isKnee) {
    const matchedComp = KNEE_COMPONENTS.find((comp) =>
      comp.keywords.every((kw) => lower.includes(kw))
    );

    if (!matchedComp) {
      return {
        status: 'ambiguous_variant',
        matchedCategory: 'knee_implant',
        matchedVariant: 'Knee Implant (Component/Material Unspecified)',
        ceilingPerUnitInr: null,
        ceilingRangeText: '₹5,443.79–₹83,546.87 per listed component (excl. GST)',
        billedPerUnitInr: unitAmountInr,
        quantity: qty,
        deltaPerUnitInr: null,
        orderReference: KNEE_ORDER_REF,
        gstNote: GST_NOTE,
        advice:
          'Itemized component & material (CoCr / Titanium / Revision) not specified. Request itemized sticker/invoice and compare against ₹5,443.79–₹83,546.87 per component.',
      };
    }

    const ceiling = matchedComp.ceilingInr;
    const delta = Math.round((unitAmountInr - ceiling) * 100) / 100;
    const exceeds = unitAmountInr > ceiling;

    return {
      status: exceeds ? 'exceeds_excl_gst_check_invoice' : 'within_cap',
      matchedCategory: 'knee_implant',
      matchedVariant: matchedComp.label,
      ceilingPerUnitInr: ceiling,
      ceilingRangeText: `₹${ceiling.toLocaleString('en-IN')} / component (excl. GST)`,
      billedPerUnitInr: unitAmountInr,
      quantity: qty,
      deltaPerUnitInr: delta,
      orderReference: KNEE_ORDER_REF,
      gstNote: GST_NOTE,
      advice: exceeds
        ? `Verify GST + Brand/Model/Batch sticker & manufacturer invoice. Pre-GST NPPA cap is ₹${ceiling.toLocaleString('en-IN')}.`
        : `Within NPPA pre-GST cap of ₹${ceiling.toLocaleString('en-IN')}.`,
    };
  }

  return {
    status: 'no_match',
    matchedCategory: null,
    matchedVariant: null,
    ceilingPerUnitInr: null,
    ceilingRangeText: null,
    billedPerUnitInr: unitAmountInr,
    quantity: qty,
    deltaPerUnitInr: null,
    orderReference: null,
    gstNote: null,
    advice: null,
  };
}
