import { describe, expect, it } from 'vitest';
import { classifyIntent } from '@/lib/intentClassifier';
import { createSeedState } from '@/lib/seedData';
import {
  addMedicationWithSchedule,
  initiateReminder,
  processVoiceResponse,
  simulateNoResponseAttempt,
} from '@/lib/adherenceEngine';

describe('Intent Classifier — Multilingual & Clinical Safety Precedence', () => {
  it('1. classifies Hindi medication confirmation correctly', () => {
    const res1 = classifyIntent('हाँ, दवाई ले ली', 'hi-IN');
    const res2 = classifyIntent('दवाई खा ली', 'hi-IN');
    expect(res1.intent).toBe('TAKEN');
    expect(res2.intent).toBe('TAKEN');
  });

  it('2. classifies Tamil medication confirmation correctly', () => {
    const res1 = classifyIntent('சாப்பிட்டேன்', 'ta-IN');
    const res2 = classifyIntent('மருந்து எடுத்துக்கிட்டேன்', 'ta-IN');
    expect(res1.intent).toBe('TAKEN');
    expect(res2.intent).toBe('TAKEN');
  });

  it('3. classifies Indian English medication confirmation correctly', () => {
    const res1 = classifyIntent('Yes, I have taken it', 'en-IN');
    const res2 = classifyIntent('Already taken my medicine', 'en-IN');
    expect(res1.intent).toBe('TAKEN');
    expect(res2.intent).toBe('TAKEN');
  });

  it('4. classifies Hinglish medication confirmation correctly', () => {
    const res1 = classifyIntent('Haan, le li.', 'en-IN');
    const res2 = classifyIntent('Kha liya', 'hi-IN');
    expect(res1.intent).toBe('TAKEN');
    expect(res2.intent).toBe('TAKEN');
  });

  it('5. classifies delayed responses across languages correctly', () => {
    expect(classifyIntent('Baad mein loongi', 'hi-IN').intent).toBe('DELAYED');
    expect(classifyIntent('I will take it later', 'en-IN').intent).toBe('DELAYED');
    expect(classifyIntent('பிறகு எடுத்துக்கொள்கிறேன்', 'ta-IN').intent).toBe('DELAYED');
  });

  it('6. classifies health concerns across languages correctly', () => {
    expect(classifyIntent('Mujhe chakkar aa raha hai', 'hi-IN').intent).toBe('HEALTH_CONCERN');
    expect(classifyIntent('I have pain', 'en-IN').intent).toBe('HEALTH_CONCERN');
    expect(classifyIntent('I feel dizzy', 'en-IN').intent).toBe('HEALTH_CONCERN');
    expect(classifyIntent('தலை சுத்துது', 'ta-IN').intent).toBe('HEALTH_CONCERN');
  });

  it('7. ensures health concerns strictly override positive confirmation when both appear', () => {
    const hinglishMixed = classifyIntent('Haan le li par mujhe chakkar aa raha hai', 'hi-IN');
    const englishMixed = classifyIntent('Yes I took it, but I feel dizzy', 'en-IN');
    const tamilMixed = classifyIntent('சாப்பிட்டேன் ஆனா தலை சுத்துது', 'ta-IN');

    expect(hinglishMixed.intent).toBe('HEALTH_CONCERN');
    expect(hinglishMixed.overrideApplied).toBe('HEALTH_CONCERN_PRECEDENCE');
    expect(englishMixed.intent).toBe('HEALTH_CONCERN');
    expect(tamilMixed.intent).toBe('HEALTH_CONCERN');
  });

  it('8. keeps ambiguous and negated responses unconfirmed', () => {
    expect(classifyIntent('', 'en-IN').intent).toBe('UNCONFIRMED');
    expect(classifyIntent('hmm hello', 'en-IN').intent).toBe('UNCONFIRMED');
    expect(classifyIntent('pata nahi kya bola', 'hi-IN').intent).toBe('UNCONFIRMED');
    expect(classifyIntent('okay', 'en-IN').intent).toBe('UNCONFIRMED');
    expect(classifyIntent('Nahi liya', 'hi-IN').intent).toBe('UNCONFIRMED');
    expect(classifyIntent('Not taken yet', 'en-IN').intent).toBe('UNCONFIRMED');
  });
});

describe('Adherence Engine — State Transitions, Safety Gates & Escalation', () => {
  it('9. updates adherence ledger when TAKEN response is processed', () => {
    const seed = createSeedState();
    const initialCount = seed.adherenceEvents.length;

    const outcome = processVoiceResponse(seed, {
      reminderId: seed.reminders[1].id, // Amlodipine scheduled
      utterance: 'Haan, le li.',
    });

    expect(outcome.classification.intent).toBe('TAKEN');
    expect(outcome.reminder.status).toBe('completed');
    expect(outcome.adherenceEvent?.status).toBe('TAKEN');
    expect(outcome.state.adherenceEvents.length).toBe(initialCount + 1);
  });

  it('10. records DELAYED events without modifying prescribed schedules or dosages', () => {
    const seed = createSeedState();
    const targetSchedule = seed.schedules.find((s) => s.id === 'sched-amlodipine-01')!;
    const targetMed = seed.medications.find((m) => m.id === targetSchedule.medicationId)!;

    const outcome = processVoiceResponse(seed, {
      reminderId: seed.reminders[1].id,
      utterance: 'I will take it later',
    });

    const updatedSchedule = outcome.state.schedules.find((s) => s.id === 'sched-amlodipine-01')!;
    const updatedMed = outcome.state.medications.find((m) => m.id === targetMed.id)!;

    expect(outcome.reminder.status).toBe('delayed');
    expect(outcome.adherenceEvent?.status).toBe('DELAYED');
    expect(updatedSchedule.scheduledTime).toBe(targetSchedule.scheduledTime);
    expect(updatedMed.dosage).toBe(targetMed.dosage);
  });

  it('11. triggers escalation only after two unanswered callback attempts', () => {
    const seed = createSeedState();
    const targetReminderId = seed.reminders[1].id;

    // Attempt 1: Retry prompt, no missed escalation yet
    const attempt1 = simulateNoResponseAttempt(seed, targetReminderId);
    expect(attempt1.reminder.attemptCount).toBe(1);
    expect(attempt1.reminder.status).toBe('awaiting_response');
    expect(attempt1.escalationTriggered).toBe(false);
    expect(attempt1.alertCreated).toBeUndefined();

    // Attempt 2: Escalate to caregiver
    const attempt2 = simulateNoResponseAttempt(attempt1.state, targetReminderId);
    expect(attempt2.reminder.attemptCount).toBe(2);
    expect(attempt2.reminder.status).toBe('escalated');
    expect(attempt2.escalationTriggered).toBe(true);
    expect(attempt2.adherenceEvent?.status).toBe('MISSED');
    expect(attempt2.alertCreated?.type).toBe('MISSED_AFTER_CALLBACKS');
    expect(attempt2.alertCreated?.priority).toBe('high');
  });

  it('12. handles duplicate TAKEN confirmations safely without creating duplicate ledger events', () => {
    const seed = createSeedState();
    const targetReminderId = seed.reminders[1].id;

    const first = processVoiceResponse(seed, {
      reminderId: targetReminderId,
      utterance: 'Yes, I have taken it',
    });
    const eventsAfterFirst = first.state.adherenceEvents.length;

    const second = processVoiceResponse(first.state, {
      reminderId: targetReminderId,
      utterance: 'Haan le li',
    });

    expect(second.isDuplicateConfirmation).toBe(true);
    expect(second.state.adherenceEvents.length).toBe(eventsAfterFirst);
  });

  it('blocks unverified medications from activating schedules or initiating reminders', () => {
    const seed = createSeedState();
    const added = addMedicationWithSchedule(seed, {
      patientId: seed.activePatientId,
      name: 'Glimepiride 1mg',
      friendlyLabel: 'Morning sugar pill',
      dosage: '1 tablet',
      scheduledTime: '07:30',
      mealRelation: 'before_food',
      visualDescription: 'Small blue tablet',
      verifiedByCaregiver: false,
    });

    expect(added.ok).toBe(true);
    expect(added.schedule?.active).toBe(false);

    const init = initiateReminder(added.state, added.schedule!.id);
    expect(init.ok).toBe(false);
    expect(init.error).toContain('unverified');
  });
});
