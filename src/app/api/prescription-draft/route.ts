import { NextRequest, NextResponse } from 'next/server';
import {
  ParsedPrescriptionDraft,
  parsePrescriptionNoteLocally,
} from '@/lib/prescriptionParser';
import { isValidTime24 } from '@/lib/dateUtils';
import { MealRelation } from '@/types/domain';

const GEMINI_MODEL = 'gemini-3.8-flash';
const MAX_PRESCRIPTION_TEXT_LENGTH = 4000;

function sanitizeMealRelation(value: unknown): MealRelation {
  if (value === 'before_food' || value === 'after_food' || value === 'no_meal_relation') {
    return value;
  }
  return 'after_food';
}

function sanitizeField(value: unknown, fallback: string, maxLen: number): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[\u0000-\u001F\u007F]/g, ' ').trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

export async function POST(request: NextRequest) {
  let rawText = '';
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json(
        { error: 'Request body must be a JSON object with prescriptionText.' },
        { status: 400 }
      );
    }
    const candidate = (body as { prescriptionText?: unknown }).prescriptionText;
    if (typeof candidate !== 'string') {
      return NextResponse.json(
        { error: 'prescriptionText must be a non-empty string.' },
        { status: 400 }
      );
    }
    rawText = candidate.trim();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  if (!rawText) {
    return NextResponse.json(
      { error: 'Please paste a prescription note to draft fields.' },
      { status: 400 }
    );
  }

  if (rawText.length > MAX_PRESCRIPTION_TEXT_LENGTH) {
    return NextResponse.json(
      {
        error: `Prescription text exceeds ${MAX_PRESCRIPTION_TEXT_LENGTH} character limit.`,
      },
      { status: 413 }
    );
  }

  const localFallback = parsePrescriptionNoteLocally(rawText);
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;

  if (!apiKey) {
    return NextResponse.json(localFallback);
  }

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;

    const prompt = [
      'Extract a structured UNVERIFIED medication draft from the caregiver-provided prescription text below.',
      'Rules: Do not invent missing dosages or prescribe new drugs. Return strict JSON with keys:',
      'name (string), friendlyLabel (string), dosage (string), scheduledTime (HH:MM 24h), mealRelation ("before_food" | "after_food" | "no_meal_relation"), visualDescription (string).',
      `Prescription text: """${rawText.slice(0, 1200)}"""`,
    ].join('\n');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      }),
    });
    clearTimeout(timer);

    if (!response.ok) {
      return NextResponse.json(localFallback);
    }

    const payload = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const jsonText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!jsonText) {
      return NextResponse.json(localFallback);
    }

    const parsed = JSON.parse(jsonText) as Record<string, unknown>;
    const draft: ParsedPrescriptionDraft = {
      name: sanitizeField(parsed.name, localFallback.name, 120),
      friendlyLabel: sanitizeField(parsed.friendlyLabel, localFallback.friendlyLabel, 120),
      dosage: sanitizeField(parsed.dosage, localFallback.dosage, 80),
      scheduledTime:
        typeof parsed.scheduledTime === 'string' && isValidTime24(parsed.scheduledTime)
          ? parsed.scheduledTime.trim()
          : localFallback.scheduledTime,
      mealRelation: sanitizeMealRelation(parsed.mealRelation),
      visualDescription: sanitizeField(
        parsed.visualDescription,
        localFallback.visualDescription,
        240
      ),
      source: 'gemini-3.8-flash',
      warning:
        'AI-assisted unverified draft (gemini-3.8-flash). Caregiver MUST verify all fields against the physical prescription before activation.',
    };

    return NextResponse.json(draft);
  } catch {
    return NextResponse.json(localFallback);
  }
}
