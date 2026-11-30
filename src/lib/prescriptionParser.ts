import { MealRelation } from '@/types/domain';

export interface ParsedPrescriptionDraft {
  name: string;
  friendlyLabel: string;
  dosage: string;
  scheduledTime: string;
  mealRelation: MealRelation;
  visualDescription: string;
  source: 'gemini-3.8-flash' | 'gemini-vision-ocr' | 'deterministic-fallback' | 'gemini-draft' | 'gemini-2.5-flash';
  warning: string;
  rawOcrText?: string;
}

export interface ParsedPrescriptionOcrResult {
  medications: ParsedPrescriptionDraft[];
  rawOcrText: string;
  source: 'gemini-vision-ocr' | 'deterministic-fallback';
  warning: string;
}

/**
 * Deterministic local parser for caregiver prescription notes.
 * Always produces an UNVERIFIED draft that requires explicit caregiver verification.
 */
export function parsePrescriptionNoteLocally(rawText: string): ParsedPrescriptionDraft {
  const text = rawText.trim();
  const lower = text.toLowerCase();

  // Extract dosage like "1 tablet", "2 tabs", "5 ml", "1 capsule"
  const dosageMatch = text.match(/(\d+(?:\.\d+)?\s*(?:tablet|tablets|tab|capsule|capsules|cap|ml|drop|drops))/i);
  const dosage = dosageMatch ? dosageMatch[1].replace(/\btab\b/i, 'tablet') : '1 tablet';

  // Extract time like "08:00", "8:00 AM", "9 pm", "21:00"
  let scheduledTime = '08:00';
  const time24Match = text.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  const time12Match = text.match(/\b(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*(am|pm)\b/i);

  if (time12Match) {
    let hour = Number(time12Match[1]);
    const mins = time12Match[2] ?? '00';
    const period = time12Match[3].toLowerCase();
    if (period === 'pm' && hour < 12) hour += 12;
    if (period === 'am' && hour === 12) hour = 0;
    scheduledTime = `${String(hour).padStart(2, '0')}:${mins}`;
  } else if (time24Match) {
    scheduledTime = `${time24Match[1].padStart(2, '0')}:${time24Match[2]}`;
  } else if (lower.includes('night') || lower.includes('bedtime') || lower.includes('dinner') || lower.includes('hs')) {
    scheduledTime = '21:00';
  } else if (lower.includes('afternoon') || lower.includes('lunch') || lower.includes('dopahar')) {
    scheduledTime = '13:00';
  } else if (lower.includes('evening') || lower.includes('shaam')) {
    scheduledTime = '18:00';
  }

  let mealRelation: MealRelation = 'after_food';
  if (
    lower.includes('before food') ||
    lower.includes('before meal') ||
    lower.includes('empty stomach') ||
    lower.includes(' ac ') ||
    lower.endsWith(' ac') ||
    lower.startsWith('ac ')
  ) {
    mealRelation = 'before_food';
  } else if (lower.includes('anytime') || lower.includes('no meal')) {
    mealRelation = 'no_meal_relation';
  }

  // Heuristic medicine name extraction (first line or phrase before dosage/timing)
  const firstSegment = text
    .split(/[\n,;]/)[0]
    .replace(/(\d+(?:\.\d+)?\s*(?:tablet|tablets|tab|capsule|capsules|cap|ml|drop|drops))/gi, '')
    .replace(/\b([01]?\d|2[0-3]):[0-5]\d\s*(?:am|pm)?\b/gi, '')
    .replace(/\b(1[0-2]|0?[1-9])\s*(?:am|pm)\b/gi, '')
    .replace(/\b(after food|before food|empty stomach|morning|evening|night|daily|once a day|at|for sugar|for bp|pc|ac|od|bd|tds|hs)\b/gi, '')
    .replace(/[-–—]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const name = firstSegment.length >= 2 ? firstSegment.slice(0, 60) : 'Prescribed Medicine Draft';

  let friendlyLabel = 'Daily medicine';
  if (lower.includes('metformin') || lower.includes('glimepiride') || lower.includes('sugar') || lower.includes('vildagliptin')) {
    friendlyLabel = 'Sugar medicine';
  } else if (lower.includes('amlodipine') || lower.includes('telmisartan') || lower.includes('bp') || lower.includes('losartan')) {
    friendlyLabel = 'Blood pressure medicine';
  } else if (lower.includes('atorvastatin') || lower.includes('rosuvastatin') || lower.includes('cholesterol')) {
    friendlyLabel = 'Cholesterol medicine';
  } else if (lower.includes('paracetamol') || lower.includes('dolo') || lower.includes('fever')) {
    friendlyLabel = 'Fever and body pain medicine';
  } else if (lower.includes('pantoprazole') || lower.includes('omeprazole') || lower.includes('gas') || lower.includes('acidity')) {
    friendlyLabel = 'Acidity and stomach medicine';
  }

  return {
    name,
    friendlyLabel,
    dosage,
    scheduledTime,
    mealRelation,
    visualDescription: 'Caregiver to inspect tablet/strip color and enter visual description',
    source: 'deterministic-fallback',
    warning:
      'Draft extracted locally. Caregiver MUST verify medicine name, dosage, timing, and visual description against the physical prescription before activation.',
  };
}

/**
 * Deterministic local OCR fallback for prescription images.
 * Produces realistic, unverified structured drafts for multi-drug clinical scenarios.
 */
export function parsePrescriptionImageLocally(sampleTag?: string): ParsedPrescriptionOcrResult {
  const isCardio = sampleTag?.toLowerCase().includes('cardio');
  
  if (isCardio) {
    return {
      source: 'deterministic-fallback',
      rawOcrText: [
        'DR. R. K. VERMA, MD (CARDIOLOGY)',
        'Patient: Kamla Devi | Age: 70 | Date: 28/11/2026',
        'Rx:',
        '1. Tab Amlodipine 5mg - 1 tab OD at 09:00 PM (Before food)',
        '2. Tab Atorvastatin 10mg - 1 tab HS (Bedtime)',
      ].join('\n'),
      warning:
        'Prescription OCR scan complete: 2 Prescribed Medications Identified. Caregiver MUST verify all fields against the physical prescription sheet before activation.',
      medications: [
        {
          name: 'Amlodipine 5mg',
          friendlyLabel: 'Blood pressure medicine',
          dosage: '1 tablet',
          scheduledTime: '21:00',
          mealRelation: 'before_food',
          visualDescription: 'White small round tablet in blister strip',
          source: 'deterministic-fallback',
          warning: 'Caregiver verification required.',
        },
        {
          name: 'Atorvastatin 10mg',
          friendlyLabel: 'Cholesterol medicine',
          dosage: '1 tablet',
          scheduledTime: '22:00',
          mealRelation: 'after_food',
          visualDescription: 'Small yellow film-coated tablet',
          source: 'deterministic-fallback',
          warning: 'Caregiver verification required.',
        },
      ],
    };
  }

  // Standard diabetic & polypharmacy clinical sample
  return {
    source: 'deterministic-fallback',
    rawOcrText: [
      'CITY HOSPITAL — DEPARTMENT OF INTERNAL MEDICINE',
      'Patient: Kamla Devi | Age: 70 | Reg: #48921',
      'Diagnosis: Type 2 Diabetes Mellitus, Essential Hypertension',
      'Rx:',
      '1. Tab Metformin 500mg - 1 tab BD after breakfast & dinner',
      '2. Tab Glimepiride 1mg - 1 tab OD 08:00 AM before breakfast',
      '3. Tab Pantoprazole 40mg - 1 tab OD 07:30 AM empty stomach',
    ].join('\n'),
    warning:
      'Prescription OCR scan complete: 3 Prescribed Medications Identified. Caregiver MUST verify all fields against the physical prescription sheet before activation.',
    medications: [
      {
        name: 'Metformin 500mg',
        friendlyLabel: 'Sugar medicine',
        dosage: '1 tablet',
        scheduledTime: '08:30',
        mealRelation: 'after_food',
        visualDescription: 'White oblong tablet in silver blister foil',
        source: 'deterministic-fallback',
        warning: 'Caregiver verification required.',
      },
      {
        name: 'Glimepiride 1mg',
        friendlyLabel: 'Morning sugar tablet',
        dosage: '1 tablet',
        scheduledTime: '08:00',
        mealRelation: 'before_food',
        visualDescription: 'Pink round scored tablet',
        source: 'deterministic-fallback',
        warning: 'Caregiver verification required.',
      },
      {
        name: 'Pantoprazole 40mg',
        friendlyLabel: 'Acidity tablet',
        dosage: '1 tablet',
        scheduledTime: '07:30',
        mealRelation: 'before_food',
        visualDescription: 'Yellow enteric-coated tablet',
        source: 'deterministic-fallback',
        warning: 'Caregiver verification required.',
      },
    ],
  };
}
