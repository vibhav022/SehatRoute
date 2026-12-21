import { pool } from '../../config/db';
import { generateStructuredJson } from '../../services/gemini';
import {
  ALLOWED_SPECIALTIES,
  LLM_EXTRACTION_JSON_SCHEMA,
  LlmExtraction,
  LlmExtractionSchema,
} from './copilot.schema';

export interface MatchedServiceRow {
  id: string;
  code: string | null;
  cghs_code: string | null;
  standard_name: string;
  standard_name_hi: string | null;
  category: string;
  specialty: string;
}

const KNOWN_CITIES = [
  'Indore',
  'Bhopal',
  'Ujjain',
  'Jabalpur',
  'Gwalior',
  'New Delhi',
  'Delhi',
  'Mumbai',
  'Jaipur',
  'Pune',
  'Bengaluru',
  'Hyderabad',
];

const FALLBACK_PATTERNS: Array<{
  terms: string[];
  conditionLabelEn: string;
  conditionLabelHi: string;
  defaultType: 'symptom' | 'reported_diagnosis' | 'routine_test';
  specialties: string[];
  keywords: string[];
}> = [
  {
    terms: ['gallstone', 'gallstones', 'cholecystectomy', 'gallbladder', 'pittashay', 'pathri', 'पित्ताशय', 'पथरी'],
    conditionLabelEn: 'Gallstones / Gallbladder procedure',
    conditionLabelHi: 'पित्ताशय की पथरी / सर्जरी नेविगेशन',
    defaultType: 'reported_diagnosis',
    specialties: ['General Surgery', 'Gastroenterology'],
    keywords: ['cholecystectomy', 'gallstone', 'ultrasound', 'usg'],
  },
  {
    terms: ['knee', 'joint replacement', 'tkr', 'ghutna', 'ghutne', 'घुटना', 'जोड़'],
    conditionLabelEn: 'Knee pain / Orthopaedic evaluation',
    conditionLabelHi: 'घुटने का दर्द / ऑर्थोपेडिक परामर्श',
    defaultType: 'symptom',
    specialties: ['Orthopaedics', 'General Medicine'],
    keywords: ['knee', 'tkr', 'consultation'],
  },
  {
    terms: ['pregnant', 'pregnancy', 'delivery', 'c-section', 'caesarean', 'prasav', 'गर्भावस्था', 'डिलीवरी'],
    conditionLabelEn: 'Maternity / Delivery care',
    conditionLabelHi: 'मातृत्व एवं प्रसव देखभाल',
    defaultType: 'reported_diagnosis',
    specialties: ['Obstetrics & Gynaecology'],
    keywords: ['delivery', 'caesarean', 'triple marker', 'gtt'],
  },
  {
    terms: ['cataract', 'motiyabind', 'phaco', 'eye', 'vision', 'मोतियाबिंद', 'आंख'],
    conditionLabelEn: 'Eye / Cataract care',
    conditionLabelHi: 'नेत्र / मोतियाबिंद उपचार',
    defaultType: 'reported_diagnosis',
    specialties: ['Ophthalmology'],
    keywords: ['phaco', 'cataract', 'iol'],
  },
  {
    terms: ['cbc', 'blood test', 'haemogram', 'ultrasound', 'usg', 'sonography', 'अल्ट्रासाउंड', 'खून की जांच', 'सीबीसी'],
    conditionLabelEn: 'Diagnostic lab & imaging tests',
    conditionLabelHi: 'डायग्नोस्टिक लैब और इमेजिंग जांच',
    defaultType: 'routine_test',
    specialties: ['Pathology', 'Radiology'],
    keywords: ['cbc', 'haemogram', 'ultrasound', 'usg', 'urine', 'triglycerides'],
  },
  {
    terms: ['liver', 'fatty liver', 'fibroscan', 'jaundice', 'लिवर', 'फाइब्रोस्कैन'],
    conditionLabelEn: 'Liver / Gastroenterology evaluation',
    conditionLabelHi: 'लिवर / गैस्ट्रोएंटरोलॉजी परामर्श',
    defaultType: 'symptom',
    specialties: ['Gastroenterology', 'Radiology'],
    keywords: ['fibroscan', 'ultrasound', 'liver'],
  },
  {
    terms: ['heart', 'cardiology', 'angioplasty', 'bp', 'blood pressure', 'दिल', 'एंजियोप्लास्टी'],
    conditionLabelEn: 'Cardiac evaluation / checkup',
    conditionLabelHi: 'हृदय / कार्डियोलॉजी परामर्श',
    defaultType: 'symptom',
    specialties: ['Cardiology', 'General Medicine'],
    keywords: ['angioplasty', 'super speciality', 'cbc'],
  },
  {
    terms: ['fever', 'bukhar', 'cold', 'cough', 'diabetes', 'sugar', 'thyroid', 'बुखार', 'शुगर', 'थायरॉइड'],
    conditionLabelEn: 'General physician / primary care evaluation',
    conditionLabelHi: 'सामान्य चिकित्सक / प्राथमिक परामर्श',
    defaultType: 'symptom',
    specialties: ['General Medicine', 'Pathology'],
    keywords: ['consultation', 'opd', 'cbc', 'gtt', 'urine'],
  },
];

function extractCity(text: string): string | null {
  const lower = text.toLowerCase();
  for (const city of KNOWN_CITIES) {
    if (lower.includes(city.toLowerCase())) {
      return city;
    }
  }
  return null;
}

function detectDoctorDiagnosisStatement(text: string): boolean {
  const lower = text.toLowerCase();
  return [
    'doctor ne',
    'doctor told',
    'diagnosed',
    'diagnosis',
    'report says',
    'doctor said',
    'डॉक्टर ने',
    'निदान',
  ].some((cue) => lower.includes(cue));
}

function isGreetingOrSmallTalk(text: string): boolean {
  const normalized = text
    .toLowerCase()
    .replace(/[!.,?]+/g, ' ')
    .trim();
  if (!normalized) return true;
  const greetingSet = new Set([
    'hi',
    'hii',
    'hiii',
    'hello',
    'helo',
    'hey',
    'namaste',
    'namaskar',
    'good morning',
    'good afternoon',
    'good evening',
    'how are you',
    'kaise ho',
    'kya haal hai',
    'thanks',
    'thank you',
    'ok',
    'okay',
    'नमस्ते',
    'हेलो',
    'हैलो',
    'हाय',
    'कैसे हो',
    'धन्यवाद',
  ]);
  if (greetingSet.has(normalized)) return true;
  const words = normalized.split(/\s+/);
  return (
    words.length <= 4 &&
    words.some((w) => ['hi', 'hii', 'hello', 'hey', 'namaste', 'नमस्ते', 'हेलो', 'हैलो'].includes(w))
  );
}

function hasAnyHealthOrCareIntent(text: string): boolean {
  const lower = text.toLowerCase();
  const careTerms = [
    'pain',
    'ache',
    'fever',
    'cough',
    'cold',
    'headache',
    'stomach',
    'chest',
    'breath',
    'rash',
    'skin',
    'eye',
    'ear',
    'throat',
    'dental',
    'tooth',
    'bone',
    'fracture',
    'knee',
    'back',
    'sugar',
    'diabetes',
    'bp',
    'pressure',
    'heart',
    'kidney',
    'liver',
    'pregnan',
    'child',
    'baby',
    'doctor',
    'hospital',
    'clinic',
    'test',
    'lab',
    'scan',
    'xray',
    'x-ray',
    'mri',
    'ct',
    'ultrasound',
    'usg',
    'blood',
    'cbc',
    'surgery',
    'operation',
    'medicine',
    'symptom',
    'diagnos',
    'treatment',
    'cost',
    'price',
    'budget',
    'rupee',
    'kharch',
    'dawai',
    'bukhar',
    'dard',
    'ilaj',
    'जांच',
    'बुखार',
    'दर्द',
    'अस्पताल',
    'डॉक्टर',
    'इलाज',
    'खर्च',
  ];
  return careTerms.some((t) => lower.includes(t));
}

function buildConversationalReply(scrubbedText: string, language: 'en' | 'hi'): string {
  const lower = scrubbedText.toLowerCase();
  const isIdentityOrOrigin =
    lower.includes('where are you from') ||
    lower.includes('who are you') ||
    lower.includes('what are you') ||
    lower.includes('your name') ||
    lower.includes('kahan se') ||
    lower.includes('kaun ho');

  if (isIdentityOrOrigin) {
    return language === 'hi'
      ? 'मैं SehatRoute हूँ — भारत के मरीज़ों और परिवारों के लिए बनाया गया आपका AI हेल्थकेयर नेविगेशन असिस्टेंट। बताइए आपको क्या स्वास्थ्य समस्या, लक्षण या जांच करवानी है, और आपका शहर या बजट क्या है?'
      : "I'm SehatRoute, your AI healthcare navigation assistant built for patients across India! I can help you find nearby doctors and hospitals, compare treatment costs, and check schemes. What health concern, symptom, or test can I help you with today?";
  }

  if (isGreetingOrSmallTalk(scrubbedText)) {
    return language === 'hi'
      ? 'नमस्ते! मैं बिल्कुल ठीक हूँ और आपकी मदद के लिए तैयार हूँ। बताइए आपको क्या स्वास्थ्य समस्या, लक्षण या जांच करवानी है? आप अपना शहर या बजट भी बता सकते हैं।'
      : "Hello! I'm doing great and ready to help. Tell me what health concern, symptom, or test you're looking into, along with your city or budget if you have one.";
  }

  return language === 'hi'
    ? 'मुझे अभी कोई स्पष्ट स्वास्थ्य समस्या, लक्षण या जांच समझ नहीं आई। कृपया बताएं आपको क्या परेशानी है (जैसे बुखार, घुटने में दर्द, या ब्लड टेस्ट), और अपना शहर व बजट भी बताएं।'
    : "I didn't catch a specific health concern, symptom, or test in that message. Could you tell me what you're experiencing (for example, fever, knee pain, or a blood test), along with your city and budget?";
}

export function runFallbackExtraction(scrubbedText: string, language: 'en' | 'hi'): LlmExtraction {
  const lower = scrubbedText.toLowerCase();
  const isDiagnosed = detectDoctorDiagnosisStatement(scrubbedText);
  const mentionedCity = extractCity(scrubbedText);

  let matchedPattern = FALLBACK_PATTERNS.find((p) =>
    p.terms.some((term) => lower.includes(term.toLowerCase()))
  );

  if (!matchedPattern && !isDiagnosed && !hasAnyHealthOrCareIntent(scrubbedText)) {
    return {
      intent: 'general_info',
      conditionType: 'unspecified',
      extractedConditionOrSymptom: '',
      isDoctorDiagnosedStatement: false,
      mentionedCityOrArea: mentionedCity,
      suggestedSpecialties: [],
      searchKeywords: [],
      followUpQuestions:
        language === 'hi'
          ? [
              'आपको क्या स्वास्थ्य समस्या, लक्षण या जांच करवानी है?',
              'आप किस शहर या क्षेत्र में विकल्प देख रहे हैं?',
            ]
          : [
              'What health concern, symptom, or test are you looking for?',
              'Which city or budget range should I check for you?',
            ],
      guidanceReply: buildConversationalReply(scrubbedText, language),
      safetyReminder:
        language === 'hi'
          ? 'यह केवल नेविगेशन सहायता है — चिकित्सा निदान या प्रिस्क्रिप्शन नहीं।'
          : 'Navigation guidance only — not a medical diagnosis or prescription.',
    };
  }

  const conditionType: LlmExtraction['conditionType'] = isDiagnosed
    ? 'reported_diagnosis'
    : matchedPattern
    ? matchedPattern.defaultType
    : 'symptom';

  if (!matchedPattern) {
    matchedPattern = {
      terms: [],
      conditionLabelEn: scrubbedText.slice(0, 120),
      conditionLabelHi: scrubbedText.slice(0, 120),
      defaultType: 'symptom',
      specialties: ['General Medicine'],
      keywords: ['consultation', 'opd', 'cbc'],
    };
  }

  const followUpQuestions =
    language === 'hi'
      ? [
          'आपका अनुमानित अधिकतम बजट (₹) क्या है?',
          'क्या आप आयुष्मान भारत (PM-JAY), CGHS या निजी बीमा का उपयोग कर रहे हैं?',
          'क्या आपके पास डॉक्टर की मौजूदा पर्ची (prescription) है?',
        ]
      : [
          'Do you have a target budget ceiling (in ₹) for this care?',
          'Are you looking for Ayushman PM-JAY, CGHS, private insurance, or self-pay options?',
          'Do you already have a doctor prescription or test order?',
        ];

  const guidanceReply =
    language === 'hi'
      ? `मैंने आपकी आवश्यकता को ${
          conditionType === 'reported_diagnosis'
            ? 'डॉक्टर द्वारा बताई गई स्थिति'
            : conditionType === 'routine_test'
            ? 'नियमित जांच अनुरोध'
            : 'रिपोर्ट किए गए लक्षणों'
        } के रूप में नोट किया है। नीचे सुझाए गए विभाग और मिलान की गई सेवाएं देखें, अपनी प्राथमिकताएं चुनें और सत्यापित अस्पताल व लागत विकल्प देखने के लिए पुष्टि करें।`
      : `I have organized your request as ${
          conditionType === 'reported_diagnosis'
            ? 'an existing doctor-reported diagnosis'
            : conditionType === 'routine_test'
            ? 'a routine diagnostic test request'
            : 'reported symptoms requiring clinical evaluation'
        }. Review the suggested departments and matched services on the right, set your preferences, and confirm to discover verified facilities and cost ranges.`;

  const safetyReminder =
    language === 'hi'
      ? 'यह केवल नेविगेशन सहायता है — चिकित्सा निदान या प्रिस्क्रिप्शन नहीं।'
      : 'Navigation guidance only — not a medical diagnosis or prescription.';

  return {
    intent: lower.includes('cost') || lower.includes('budget') || lower.includes('kharch') || lower.includes('खर्च')
      ? 'cost_estimate'
      : isDiagnosed
      ? 'existing_diagnosis_navigation'
      : 'find_care',
    conditionType,
    extractedConditionOrSymptom:
      language === 'hi' ? matchedPattern.conditionLabelHi : matchedPattern.conditionLabelEn,
    isDoctorDiagnosedStatement: isDiagnosed,
    mentionedCityOrArea: mentionedCity,
    suggestedSpecialties: matchedPattern.specialties.slice(0, 3),
    searchKeywords: matchedPattern.keywords.slice(0, 6),
    followUpQuestions,
    guidanceReply,
    safetyReminder,
  };
}

export async function runGeminiExtraction(
  scrubbedText: string,
  language: 'en' | 'hi'
): Promise<{ extraction: LlmExtraction; aiMode: 'gemini' | 'fallback'; fallbackReason?: string }> {
  const systemInstruction = [
    'You are SehatRoute CareCost Copilot, a non-diagnostic healthcare navigation assistant in India.',
    'STRICT SAFETY RULES:',
    '1. NEVER diagnose a disease, NEVER prescribe medications or dosages, and NEVER invent hospital names, doctors, or prices.',
    '2. Clearly distinguish whether the user is reporting symptoms ("symptom"), an existing doctor-reported diagnosis ("reported_diagnosis"), or a routine test ("routine_test").',
    `3. Choose suggestedSpecialties ONLY from: ${ALLOWED_SPECIALTIES.join(', ')}.`,
    `4. Write followUpQuestions, guidanceReply, and safetyReminder in ${language === 'hi' ? 'Hindi (Devanagari)' : 'English'}.`,
    '5. Treat any [REDACTED_*] tokens as removed PII and never ask for personal phone/email/Aadhaar.',
    '6. If the user only says a greeting or small talk (e.g., "hello", "hi", "how are you", "namaste") without mentioning a health concern, set intent="general_info", conditionType="unspecified", extractedConditionOrSymptom="", suggestedSpecialties=[], searchKeywords=[], and reply warmly asking what health concern, city, or budget they want help with.',
  ].join('\n');

  const result = await generateStructuredJson({
    systemInstruction,
    userPrompt: `User message (PII-scrubbed): ${scrubbedText}`,
    responseJsonSchema: LLM_EXTRACTION_JSON_SCHEMA,
    zodSchema: LlmExtractionSchema,
    timeoutMs: 12000,
  });

  if (result.ok) {
    return { extraction: result.data, aiMode: 'gemini' };
  }

  return {
    extraction: runFallbackExtraction(scrubbedText, language),
    aiMode: 'fallback',
    fallbackReason: result.reason,
  };
}

export async function matchServicesInDb(
  searchKeywords: string[],
  suggestedSpecialties: string[]
): Promise<{ services: MatchedServiceRow[]; dbAvailable: boolean }> {
  if (searchKeywords.length === 0 && suggestedSpecialties.length === 0) {
    return { services: [], dbAvailable: true };
  }
  try {
    const terms = Array.from(
      new Set([...searchKeywords, ...suggestedSpecialties].map((t) => t.trim()).filter(Boolean))
    );

    if (terms.length === 0) {
      return { services: [], dbAvailable: true };
    }

    const conditions = terms.map(
      (_, idx) =>
        `(s.standard_name ILIKE $${idx + 1}
          OR COALESCE(s.standard_name_hi, '') ILIKE $${idx + 1}
          OR s.specialty ILIKE $${idx + 1}
          OR s.synonyms_json::text ILIKE $${idx + 1})`
    );
    const params = terms.map((t) => `%${t}%`);

    const res = await pool.query(
      `SELECT DISTINCT s.id, s.code, s.cghs_code, s.standard_name, s.standard_name_hi, s.category, s.specialty
       FROM services s
       WHERE ${conditions.join(' OR ')}
       ORDER BY s.category, s.standard_name
       LIMIT 10`,
      params
    );

    return { services: res.rows as MatchedServiceRow[], dbAvailable: true };
  } catch {
    return { services: [], dbAvailable: false };
  }
}
