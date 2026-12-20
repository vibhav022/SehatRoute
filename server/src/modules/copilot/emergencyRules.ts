export interface EmergencyCheckResult {
  isEmergency: boolean;
  category: string | null;
  matchedTerms: string[];
  messageEn: string;
  messageHi: string;
  helpline: '112';
}

interface EmergencyRule {
  category: string;
  terms: string[];
}

const EMERGENCY_RULES: EmergencyRule[] = [
  {
    category: 'cardiac_chest_pain',
    terms: [
      'chest pain',
      'severe chest pain',
      'crushing chest',
      'heart attack',
      'seene mein dard',
      'seene me dard',
      'seene mein tez dard',
      'dil ka daura',
      'सीने में दर्द',
      'सीने में तेज दर्द',
      'दिल का दौरा',
    ],
  },
  {
    category: 'breathing_distress',
    terms: [
      "can't breathe",
      'cannot breathe',
      'difficulty breathing',
      'shortness of breath',
      'breathing trouble',
      'choking',
      'saans nahi aa rahi',
      'saans lene mein takleef',
      'saans phoolna',
      'सांस नहीं आ रही',
      'सांस लेने में तकलीफ',
    ],
  },
  {
    category: 'stroke_neuro',
    terms: [
      'face drooping',
      'slurred speech',
      'weakness on one side',
      'paralysis',
      'stroke',
      'lakwa',
      'लकवा',
      'मुंह टेढ़ा',
    ],
  },
  {
    category: 'severe_bleeding_trauma',
    terms: [
      'severe bleeding',
      'heavy bleeding',
      'uncontrolled bleeding',
      'unconscious',
      'not waking up',
      'behosh',
      'behoshi',
      'seizure',
      'fits',
      'mirgi',
      'बहोश',
      'बेहोशी',
      'ज्यादा खून बह रहा',
      'दौरे पड़ना',
    ],
  },
  {
    category: 'anaphylaxis_poison_crisis',
    terms: [
      'throat swelling',
      'tongue swelling',
      'anaphylaxis',
      'poisoning',
      'swallowed poison',
      'overdose',
      'suicidal',
      'kill myself',
      'end my life',
      'zeher',
      'ज़हर',
      'आत्महत्या',
    ],
  },
];

/**
 * Pure deterministic red-flag check (<2ms, zero LLM call).
 * Runs BEFORE any AI call or latency.
 */
export function checkEmergencyRedFlags(input: string): EmergencyCheckResult {
  const normalized = input.toLowerCase().trim();
  const matchedTerms: string[] = [];
  let matchedCategory: string | null = null;

  for (const rule of EMERGENCY_RULES) {
    for (const term of rule.terms) {
      if (normalized.includes(term.toLowerCase())) {
        matchedTerms.push(term);
        if (!matchedCategory) {
          matchedCategory = rule.category;
        }
      }
    }
  }

  const isEmergency = matchedTerms.length > 0;

  return {
    isEmergency,
    category: matchedCategory,
    matchedTerms,
    messageEn:
      'Possible medical emergency detected. Call 112 immediately or go to the nearest 24x7 Emergency Department — do not wait for this app.',
    messageHi:
      'संभावित चिकित्सा आपातकाल का संकेत मिला है। तुरंत 112 पर कॉल करें या नजदीकी 24x7 इमरजेंसी अस्पताल जाएं — इस ऐप की प्रतीक्षा न करें।',
    helpline: '112',
  };
}
