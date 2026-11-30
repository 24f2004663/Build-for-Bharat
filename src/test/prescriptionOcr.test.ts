import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as ocrHandler } from '@/app/api/prescription-ocr/route';
import { parsePrescriptionImageLocally } from '@/lib/prescriptionParser';

describe('Prescription OCR Suite & Clinical Ingestion Pipeline', () => {
  it('parses diabetic polypharmacy scenario locally with verified fallback', () => {
    const result = parsePrescriptionImageLocally('diabetic');
    expect(result.medications.length).toBeGreaterThanOrEqual(2);
    expect(result.source).toBe('deterministic-fallback');
    expect(result.rawOcrText).toContain('Metformin');

    const metformin = result.medications.find((m) => m.name.includes('Metformin'));
    expect(metformin).toBeDefined();
    expect(metformin?.dosage).toBe('1 tablet');
    expect(metformin?.mealRelation).toBe('after_food');
    expect(metformin?.warning).toContain('verification required');
  });

  it('parses cardiology scenario locally with accurate timings and labels', () => {
    const result = parsePrescriptionImageLocally('cardio');
    expect(result.medications.length).toBe(2);
    const amlodipine = result.medications.find((m) => m.name.includes('Amlodipine'));
    expect(amlodipine).toBeDefined();
    expect(amlodipine?.scheduledTime).toBe('21:00');
    expect(amlodipine?.mealRelation).toBe('before_food');
    expect(amlodipine?.friendlyLabel).toContain('Blood pressure');
  });

  it('OCR API route handles samplePreset cleanly', async () => {
    const req = new NextRequest('http://localhost:3000/api/prescription-ocr', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ samplePreset: 'cardio' }),
    });

    const res = await ocrHandler(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.medications.length).toBe(2);
    expect(data.medications[0].name).toContain('Amlodipine');
  });

  it('OCR API route processes base64 image data with graceful zero-key fallback', async () => {
    // 1x1 transparent PNG as base64
    const sampleBase64 =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    const req = new NextRequest('http://localhost:3000/api/prescription-ocr', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: sampleBase64 }),
    });

    const res = await ocrHandler(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.medications.length).toBeGreaterThan(0);
    expect(data.medications[0].dosage).toBeDefined();
  });

  it('OCR API route rejects invalid request with no image or preset', async () => {
    const req = new NextRequest('http://localhost:3000/api/prescription-ocr', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    const res = await ocrHandler(req);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toContain('must include imageBase64 or samplePreset');
  });
});
