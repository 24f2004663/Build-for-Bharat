import { MealRelation } from '@/types/domain';

export interface ParsedPrescriptionDraft {
  name: string;
  friendlyLabel: string;
  dosage: string;
  scheduledTime: string;
  mealRelation: MealRelation;
  visualDescription: string;
  source: 'gemini-3.8-flash' | 'deterministic-fallback';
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
  } else if (lower.includes('night') || lower.includes('bedtime') || lower.includes('dinner')) {
    scheduledTime = '21:00';
  } else if (lower.includes('afternoon') || lower.includes('lunch')) {
    scheduledTime = '13:00';
  }

  let mealRelation: MealRelation = 'after_food';
  if (lower.includes('before food') || lower.includes('before meal') || lower.includes('empty stomach')) {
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
    .replace(/\b(after food|before food|empty stomach|morning|evening|night|daily|once a day|at|for sugar|for bp)\b/gi, '')
    .replace(/[-–—]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const name = firstSegment.length >= 2 ? firstSegment.slice(0, 60) : 'Prescribed Medicine Draft';

  let friendlyLabel = 'Daily medicine';
  if (lower.includes('metformin') || lower.includes('glimepiride') || lower.includes('sugar')) {
    friendlyLabel = 'Sugar medicine';
  } else if (lower.includes('amlodipine') || lower.includes('telmisartan') || lower.includes('bp')) {
    friendlyLabel = 'Blood pressure medicine';
  } else if (lower.includes('atorvastatin') || lower.includes('rosuvastatin')) {
    friendlyLabel = 'Cholesterol medicine';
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
