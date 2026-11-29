import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { classifyIntent } from '@/lib/intentClassifier';
import { createSeedState } from '@/lib/seedData';
import {
  addMedicationWithSchedule,
  endSimulatedReminder,
  initiateReminder,
  processVoiceResponse,
  simulateNoResponseAttempt,
} from '@/lib/adherenceEngine';
import { loadState, sanitizeState, STORAGE_KEY } from '@/lib/storage';
import { POST as draftPost } from '@/app/api/prescription-draft/route';
import { GET as healthGet } from '@/app/api/health/route';

describe('QA Regression Suite — Intent Classifier Safety & Adversarial Inputs (DEF-001)', () => {
  it('passes all 10 mandatory clinical safety cases', () => {
    expect(classifyIntent('Haan, le li', 'hi-IN').intent).toBe('TAKEN');
    expect(classifyIntent('Kha liya', 'hi-IN').intent).toBe('TAKEN');
    expect(classifyIntent('Baad mein loongi', 'hi-IN').intent).toBe('DELAYED');
    expect(classifyIntent('Mujhe chakkar aa raha hai', 'hi-IN').intent).toBe('HEALTH_CONCERN');
    expect(classifyIntent('I feel dizzy', 'en-IN').intent).toBe('HEALTH_CONCERN');
    expect(classifyIntent('சாப்பிட்டேன்', 'ta-IN').intent).toBe('TAKEN');
    expect(classifyIntent('எனக்கு தலைசுற்றுகிறது', 'ta-IN').intent).toBe('HEALTH_CONCERN');
    expect(classifyIntent('Haan le li par chakkar aa raha hai', 'hi-IN').intent).toBe(
      'HEALTH_CONCERN'
    );
    expect(classifyIntent("I haven't taken it", 'en-IN').intent).toBe('UNCONFIRMED');
    expect(classifyIntent('hmm maybe', 'en-IN').intent).toBe('UNCONFIRMED');
  });

  it('handles curly apostrophes, formal Tamil negations, empty-box idioms, and misspellings safely', () => {
    expect(classifyIntent('I haven\u2019t taken it', 'en-IN').intent).toBe('UNCONFIRMED');
    expect(classifyIntent('இன்னும் சாப்பிடவில்லை', 'ta-IN').intent).toBe('UNCONFIRMED');
    expect(classifyIntent('dabba khali hai', 'hi-IN').intent).toBe('UNCONFIRMED');
    expect(classifyIntent('Bad me lungi', 'hi-IN').intent).toBe('DELAYED');
    expect(classifyIntent('Haan le liya, sir ghoom raha hai', 'hi-IN').intent).toBe(
      'HEALTH_CONCERN'
    );
    expect(classifyIntent('No, not now, I will take it after lunch', 'en-IN').intent).toBe(
      'DELAYED'
    );
  });
});

describe('QA Regression Suite — Engine Deduplication & Edge Cases (DEF-002)', () => {
  it('prevents duplicate DELAYED events and alerts on repeated clicks', () => {
    const seed = createSeedState();
    const remId = seed.reminders[1].id;

    const first = processVoiceResponse(seed, {
      reminderId: remId,
      utterance: 'Baad mein loongi',
    });
    const eventsAfterFirst = first.state.adherenceEvents.length;
    const alertsAfterFirst = first.state.alerts.length;

    const second = processVoiceResponse(first.state, {
      reminderId: remId,
      utterance: 'I will take it later',
    });

    expect(second.isDuplicateConfirmation).toBe(true);
    expect(second.state.adherenceEvents.length).toBe(eventsAfterFirst);
    expect(second.state.alerts.length).toBe(alertsAfterFirst);
  });

  it('prevents duplicate HEALTH_CONCERN events/alerts on identical rapid repeat clicks', () => {
    const seed = createSeedState();
    const remId = seed.reminders[1].id;

    const first = processVoiceResponse(seed, {
      reminderId: remId,
      utterance: 'I feel dizzy',
    });
    const eventsAfterFirst = first.state.adherenceEvents.length;
    const alertsAfterFirst = first.state.alerts.length;

    const second = processVoiceResponse(first.state, {
      reminderId: remId,
      utterance: 'I feel dizzy',
    });

    expect(second.isDuplicateConfirmation).toBe(true);
    expect(second.state.adherenceEvents.length).toBe(eventsAfterFirst);
    expect(second.state.alerts.length).toBe(alertsAfterFirst);
  });

  it('prevents duplicate MISSED events/alerts on 3rd No-Response attempt after escalation', () => {
    const seed = createSeedState();
    const remId = seed.reminders[1].id;

    const a1 = simulateNoResponseAttempt(seed, remId);
    const a2 = simulateNoResponseAttempt(a1.state, remId);
    const eventsAfterA2 = a2.state.adherenceEvents.length;
    const alertsAfterA2 = a2.state.alerts.length;

    const a3 = simulateNoResponseAttempt(a2.state, remId);
    expect(a3.isDuplicateConfirmation).toBe(true);
    expect(a3.state.adherenceEvents.length).toBe(eventsAfterA2);
    expect(a3.state.alerts.length).toBe(alertsAfterA2);
  });

  it('rejects duplicate medication name + schedule time and invalid IDs', () => {
    const seed = createSeedState();
    const dup = addMedicationWithSchedule(seed, {
      patientId: seed.activePatientId,
      name: 'Metformin 500mg',
      friendlyLabel: 'Sugar pill',
      dosage: '1 tablet',
      scheduledTime: '08:00',
      mealRelation: 'after_food',
      visualDescription: 'White tablet',
      verifiedByCaregiver: true,
    });
    expect(dup.ok).toBe(false);
    expect(dup.errors?.[0]).toContain('already scheduled');

    const badSched = initiateReminder(seed, 'nonexistent-schedule');
    expect(badSched.ok).toBe(false);

    expect(() =>
      processVoiceResponse(seed, { reminderId: 'bad-rem-id', utterance: 'Yes' })
    ).toThrow();
  });

  it('ends a ringing simulated reminder cleanly without creating adherence events', () => {
    const seed = createSeedState();
    const started = initiateReminder(seed, 'sched-amlodipine-01');
    const remId = started.reminder!.id;
    expect(started.reminder?.status).toBe('ringing');

    const ended = endSimulatedReminder(started.state, remId);
    const rem = ended.reminders.find((r) => r.id === remId)!;
    expect(rem.status).toBe('scheduled');
    expect(ended.adherenceEvents.length).toBe(seed.adherenceEvents.length);
  });
});

describe('QA Regression Suite — LocalStorage Corruption & Recovery (DEF-003)', () => {
  it('recovers gracefully from malformed JSON and restricted storage access', () => {
    window.localStorage.setItem(STORAGE_KEY, '{not-valid-json');
    const recovered = loadState();
    expect(recovered.patients.length).toBeGreaterThan(0);
    expect(recovered.medications.length).toBeGreaterThan(0);

    const storageSpy = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    const restricted = loadState();
    expect(restricted.patients.length).toBeGreaterThan(0);
    storageSpy.mockRestore();
  });

  it('deduplicates duplicate IDs, strips corrupt records, and deactivates forged unverified schedules', () => {
    const seed = createSeedState();
    const unverifiedMed = seed.medications.find((m) => !m.verifiedByCaregiver)!;
    const unverifiedSched = seed.schedules.find((s) => s.medicationId === unverifiedMed.id)!;

    const corrupted = {
      ...seed,
      patients: [seed.patients[0], seed.patients[0], null as unknown as typeof seed.patients[0]],
      medications: [
        ...seed.medications,
        seed.medications[0],
        { id: 'bad-med' } as unknown as typeof seed.medications[0],
      ],
      schedules: [
        ...seed.schedules.map((s) => (s.id === unverifiedSched.id ? { ...s, active: true } : s)),
        seed.schedules[0],
      ],
    };

    const sanitized = sanitizeState(corrupted);
    expect(sanitized.patients.length).toBe(1);
    expect(sanitized.medications.length).toBe(seed.medications.length);
    expect(sanitized.schedules.length).toBe(seed.schedules.length);
    const checkedSched = sanitized.schedules.find((s) => s.id === unverifiedSched.id)!;
    expect(checkedSched.active).toBe(false);
  });

  it('handles empty medication lists safely', () => {
    const seed = createSeedState();
    const emptyState = sanitizeState({
      ...seed,
      medications: [],
      schedules: [],
      reminders: [],
      adherenceEvents: [],
      alerts: [],
    });
    expect(emptyState.patients.length).toBe(1);
    expect(emptyState.medications.length).toBe(0);
    expect(emptyState.schedules.length).toBe(0);
  });
});

describe('QA Regression Suite — API Validation & Offline Gemini Fallback (DEF-005)', () => {
  const originalGemini = process.env.GEMINI_API_KEY;
  const originalApiKey = process.env.API_KEY;

  afterEach(() => {
    process.env.GEMINI_API_KEY = originalGemini;
    process.env.API_KEY = originalApiKey;
  });

  it('rejects malformed JSON, non-object bodies, empty text, and >4000 char payloads', async () => {
    const badJsonReq = new NextRequest('http://localhost/api/prescription-draft', {
      method: 'POST',
      body: '{invalid',
    });
    expect((await draftPost(badJsonReq)).status).toBe(400);

    const arrayReq = new NextRequest('http://localhost/api/prescription-draft', {
      method: 'POST',
      body: JSON.stringify(['Metformin']),
    });
    expect((await draftPost(arrayReq)).status).toBe(400);

    const emptyReq = new NextRequest('http://localhost/api/prescription-draft', {
      method: 'POST',
      body: JSON.stringify({ prescriptionText: '   ' }),
    });
    expect((await draftPost(emptyReq)).status).toBe(400);

    const hugeReq = new NextRequest('http://localhost/api/prescription-draft', {
      method: 'POST',
      body: JSON.stringify({ prescriptionText: 'A'.repeat(4001) }),
    });
    expect((await draftPost(hugeReq)).status).toBe(413);
  });

  it('falls back deterministically when API key is missing or upstream Gemini fails', async () => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.API_KEY;

    const offlineReq = new NextRequest('http://localhost/api/prescription-draft', {
      method: 'POST',
      body: JSON.stringify({
        prescriptionText: 'Metformin 500mg 1 tablet after food at 08:00 AM',
      }),
    });
    const offlineRes = await draftPost(offlineReq);
    expect(offlineRes.status).toBe(200);
    const offlineBody = await offlineRes.json();
    expect(offlineBody.source).toBe('deterministic-fallback');
    expect(offlineBody.name).toBe('Metformin 500mg');

    // Simulate API key set + Gemini HTTP 503 failure
    process.env.GEMINI_API_KEY = 'fake-test-key';
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('upstream error', { status: 503 })
    );

    const failReq = new NextRequest('http://localhost/api/prescription-draft', {
      method: 'POST',
      body: JSON.stringify({
        prescriptionText: 'Amlodipine 5mg 1 tablet at 13:00',
      }),
    });
    const failRes = await draftPost(failReq);
    expect(failRes.status).toBe(200);
    const failBody = await failRes.json();
    expect(failBody.source).toBe('deterministic-fallback');

    // Health endpoint check without keys
    delete process.env.GEMINI_API_KEY;
    const healthRes = await healthGet();
    expect(healthRes.status).toBe(200);
    const healthJson = await healthRes.json();
    expect(healthJson.optionalGeminiConfigured).toBe(false);
    expect(healthJson.deterministicCore).toBe(true);
  });
});
