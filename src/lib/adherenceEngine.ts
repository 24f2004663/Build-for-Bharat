import {
  AdherenceEvent,
  CaregiverAlert,
  DawaiSunaoState,
  IntentClassificationResult,
  IntentType,
  MealRelation,
  Medication,
  MedicationSchedule,
  Patient,
  Reminder,
  SupportedLanguage,
  ValidationResult,
} from '@/types/domain';
import { classifyIntent } from './intentClassifier';
import { createStableId, formatTime12h, getTodayDateKey, isValidTime24, nowIso } from './dateUtils';

export interface CreatePatientInput {
  name: string;
  preferredGreetingName: string;
  age: number;
  preferredLanguage: SupportedLanguage;
  caregiverName: string;
  caregiverPhone: string;
  conditionsSummary?: string;
}

export interface AddMedicationInput {
  patientId: string;
  name: string;
  friendlyLabel: string;
  dosage: string;
  scheduledTime: string;
  mealRelation: MealRelation;
  visualDescription: string;
  verifiedByCaregiver: boolean;
  verificationNote?: string;
}

export interface VoiceResponseOutcome {
  state: DawaiSunaoState;
  classification: IntentClassificationResult;
  assistantReply: string;
  reminder: Reminder;
  adherenceEvent?: AdherenceEvent;
  alertCreated?: CaregiverAlert;
  isDuplicateConfirmation: boolean;
  escalationTriggered: boolean;
}

export interface ReminderInitiationResult {
  ok: boolean;
  error?: string;
  state: DawaiSunaoState;
  reminder?: Reminder;
  spokenPrompt?: string;
}

export const NON_DIAGNOSTIC_MEDICAL_GUIDANCE =
  'Check on your loved one immediately using the one-tap call action. If symptoms like dizziness, chest pain, or breathing trouble persist, seek prompt medical help or call 108 / 112. Do not adjust prescribed medication dosage without a doctor’s instruction.';

export function validatePatientInput(input: CreatePatientInput): ValidationResult {
  const errors: string[] = [];
  if (!input.name.trim()) errors.push('Patient full name is required.');
  if (!input.preferredGreetingName.trim()) errors.push('Preferred greeting name (e.g., Amma / Appa) is required.');
  if (!Number.isFinite(input.age) || input.age < 1 || input.age > 120) {
    errors.push('Patient age must be between 1 and 120.');
  }
  if (!input.caregiverName.trim()) errors.push('Caregiver name is required.');
  if (!input.caregiverPhone.trim() || input.caregiverPhone.replace(/\D/g, '').length < 8) {
    errors.push('Valid caregiver phone number (at least 8 digits) is required for alerts.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateMedicationInput(input: AddMedicationInput): ValidationResult {
  const errors: string[] = [];
  if (!input.patientId.trim()) errors.push('A patient must be selected.');
  if (!input.name.trim()) errors.push('Medication name is required.');
  if (input.name.trim().length > 120) errors.push('Medication name must be 120 characters or fewer.');
  if (!input.dosage.trim()) errors.push('Prescribed dosage is required.');
  if (input.dosage.trim().length > 80) errors.push('Prescribed dosage must be 80 characters or fewer.');
  if (!isValidTime24(input.scheduledTime)) {
    errors.push('Scheduled time must be in valid 24-hour HH:MM format.');
  }
  if (!input.visualDescription.trim()) {
    errors.push('Caregiver-confirmed visual description (e.g., tablet color/strip) is required.');
  }
  if (input.visualDescription.trim().length > 240) {
    errors.push('Visual description must be 240 characters or fewer.');
  }
  return { valid: errors.length === 0, errors };
}

export function formatMealRelation(relation: MealRelation, lang: SupportedLanguage): string {
  if (lang === 'hi-IN') {
    if (relation === 'before_food') return 'खाने से पहले';
    if (relation === 'after_food') return 'खाने के बाद';
    return 'कभी भी (भोजन से स्वतंत्र)';
  }
  if (lang === 'ta-IN') {
    if (relation === 'before_food') return 'உணவுக்கு முன்';
    if (relation === 'after_food') return 'உணவுக்குப் பிறகு';
    return 'உணவு கட்டுப்பாடு இல்லை';
  }
  if (relation === 'before_food') return 'before food';
  if (relation === 'after_food') return 'after food';
  return 'with or without food';
}

export function buildReminderPrompt(
  patient: Patient,
  medication: Medication,
  language: SupportedLanguage
): string {
  const greeting = patient.preferredGreetingName || patient.name;
  const label = medication.friendlyLabel || medication.name;
  const mealText = formatMealRelation(medication.mealRelation, language);

  if (language === 'hi-IN') {
    return `${greeting}, आपकी ${label} (${medication.name}, ${medication.dosage}, ${mealText} — ${medication.visualDescription}) लेने का समय हो गया है। क्या आपने दवाई ले ली है?`;
  }
  if (language === 'ta-IN') {
    return `${greeting}, உங்கள் ${label} (${medication.name}, ${medication.dosage}, ${mealText} — ${medication.visualDescription}) எடுத்துக்கொள்ளும் நேரம் ஆகிவிட்டது. மருந்து சாப்பிட்டீர்களா?`;
  }
  return `${greeting}, it's time for your ${label.toLowerCase()} (${medication.name}, ${medication.dosage}, ${mealText} — ${medication.visualDescription}). Have you taken it?`;
}

export function buildAssistantReply(
  intent: IntentType,
  patient: Patient,
  medication: Medication,
  language: SupportedLanguage,
  attemptCount: number
): string {
  const greeting = patient.preferredGreetingName || patient.name;
  const label = medication.friendlyLabel || medication.name;

  if (intent === 'TAKEN') {
    if (language === 'hi-IN') {
      return `ठीक है ${greeting}, मैंने आपकी ${label} दर्ज कर ली है। धन्यवाद।`;
    }
    if (language === 'ta-IN') {
      return `சரி ${greeting}, உங்கள் ${label} பதிவை சேமித்துவிட்டேன். நன்றி.`;
    }
    return `Okay ${greeting}, I have recorded that. Thank you.`;
  }

  if (intent === 'DELAYED') {
    if (language === 'hi-IN') {
      return `कोई बात नहीं ${greeting}, मैंने नोट कर लिया है कि आप ${label} बाद में लेंगी। कृपया तय समय और खुराक का ही पालन करें, दोहरी खुराक न लें।`;
    }
    if (language === 'ta-IN') {
      return `பரவாயில்லை ${greeting}, நீங்கள் ${label} பிறகு எடுத்துக்கொள்வீர்கள் என்று குறித்துள்ளேன். பரிந்துரைக்கப்பட்ட அளவை மட்டுமே பின்பற்றவும்.`;
    }
    return `Okay ${greeting}, I have noted that you will take your ${label.toLowerCase()} later. Your prescribed schedule stays unchanged; please do not take an extra dose.`;
  }

  if (intent === 'HEALTH_CONCERN') {
    if (language === 'hi-IN') {
      return `${greeting}, चिंता न करें। मैं अभी ${patient.caregiverName} को तुरंत सूचना भेज रही हूँ। कृपया आराम से बैठ जाएं।`;
    }
    if (language === 'ta-IN') {
      return `${greeting}, கவலைப்பட வேண்டாம். நான் உடனே ${patient.caregiverName} அவர்களுக்கு தகவல் அனுப்புகிறேன். தயவுசெய்து அமைதியாக அமரவும்.`;
    }
    return `${greeting}, I heard you are not feeling well. Please sit down safely. I am alerting ${patient.caregiverName} right away so they can check on you.`;
  }

  // UNCONFIRMED
  if (attemptCount >= 2) {
    if (language === 'hi-IN') {
      return `${greeting}, मुझे स्पष्ट उत्तर नहीं मिला। सुरक्षा के लिए मैं ${patient.caregiverName} को सूचना भेज रही हूँ।`;
    }
    if (language === 'ta-IN') {
      return `${greeting}, தெளிவான பதில் கிடைக்கவில்லை. பாதுகாப்பிற்காக ${patient.caregiverName} அவர்களுக்கு தகவல் அனுப்புகிறேன்.`;
    }
    return `${greeting}, I could not confirm your dose after two attempts. For your safety, I am notifying ${patient.caregiverName}.`;
  }

  if (language === 'hi-IN') {
    return `${greeting}, क्षमा करें, मैं समझ नहीं पाई। क्या आपने ${label} ले ली है? कृपया बोलें या नीचे दिया गया बटन दबाएं।`;
  }
  if (language === 'ta-IN') {
    return `${greeting}, மன்னிக்கவும், தெளிவாகக் கேட்கவில்லை. ${label} சாப்பிட்டீர்களா? தயவுசெய்து மீண்டும் சொல்லவும் அல்லது பட்டனை அழுத்தவும்.`;
  }
  return `${greeting}, sorry, I did not catch that clearly. Have you taken your ${label.toLowerCase()}? Please say yes, later, or tap a button below.`;
}

export function createPatient(
  state: DawaiSunaoState,
  input: CreatePatientInput
): { ok: boolean; errors?: string[]; state: DawaiSunaoState; patient?: Patient } {
  const validation = validatePatientInput(input);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, state };
  }

  const timestamp = nowIso();
  const patient: Patient = {
    id: createStableId('patient'),
    name: input.name.trim(),
    preferredGreetingName: input.preferredGreetingName.trim(),
    age: Math.round(input.age),
    preferredLanguage: input.preferredLanguage,
    caregiverName: input.caregiverName.trim(),
    caregiverPhone: input.caregiverPhone.trim(),
    conditionsSummary: input.conditionsSummary?.trim() || undefined,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  return {
    ok: true,
    patient,
    state: {
      ...state,
      activePatientId: patient.id,
      patients: [...state.patients, patient],
      lastUpdatedAt: timestamp,
    },
  };
}

export function updatePatientLanguage(
  state: DawaiSunaoState,
  patientId: string,
  preferredLanguage: SupportedLanguage
): DawaiSunaoState {
  const timestamp = nowIso();
  return {
    ...state,
    patients: state.patients.map((p) =>
      p.id === patientId ? { ...p, preferredLanguage, updatedAt: timestamp } : p
    ),
    lastUpdatedAt: timestamp,
  };
}

export function addMedicationWithSchedule(
  state: DawaiSunaoState,
  input: AddMedicationInput
): {
  ok: boolean;
  errors?: string[];
  state: DawaiSunaoState;
  medication?: Medication;
  schedule?: MedicationSchedule;
} {
  const validation = validateMedicationInput(input);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, state };
  }

  const patientExists = state.patients.some((p) => p.id === input.patientId);
  if (!patientExists) {
    return { ok: false, errors: ['Selected patient was not found.'], state };
  }

  const normalizedName = input.name.trim().toLowerCase();
  const normalizedTime = input.scheduledTime.trim();
  const duplicateExists = state.schedules.some((sched) => {
    if (sched.patientId !== input.patientId || sched.scheduledTime !== normalizedTime) {
      return false;
    }
    const existingMed = state.medications.find((m) => m.id === sched.medicationId);
    return existingMed?.name.trim().toLowerCase() === normalizedName;
  });
  if (duplicateExists) {
    return {
      ok: false,
      errors: [
        `"${input.name.trim()}" is already scheduled at ${formatTime12h(
          normalizedTime
        )} for this senior.`,
      ],
      state,
    };
  }

  const timestamp = nowIso();
  const todayKey = getTodayDateKey();
  const medicationId = createStableId('med');
  const scheduleId = createStableId('sched');

  const medication: Medication = {
    id: medicationId,
    patientId: input.patientId,
    name: input.name.trim(),
    friendlyLabel: input.friendlyLabel.trim() || input.name.trim(),
    dosage: input.dosage.trim(),
    visualDescription: input.visualDescription.trim(),
    mealRelation: input.mealRelation,
    verifiedByCaregiver: Boolean(input.verifiedByCaregiver),
    verifiedAt: input.verifiedByCaregiver ? timestamp : undefined,
    verificationNote: input.verificationNote?.trim() || undefined,
    createdAt: timestamp,
  };

  // Safety gate: unverified medication cannot enter active schedule
  const scheduleActive = medication.verifiedByCaregiver === true;

  const schedule: MedicationSchedule = {
    id: scheduleId,
    patientId: input.patientId,
    medicationId,
    scheduledTime: input.scheduledTime.trim(),
    timezone: 'Asia/Kolkata',
    active: scheduleActive,
    createdAt: timestamp,
  };

  const nextReminders = [...state.reminders];
  if (scheduleActive) {
    nextReminders.push({
      id: `rem-${scheduleId}-${todayKey}`,
      patientId: input.patientId,
      medicationId,
      scheduleId,
      scheduledForDate: todayKey,
      scheduledTime: schedule.scheduledTime,
      status: 'scheduled',
      attemptCount: 0,
      updatedAt: timestamp,
    });
  }

  return {
    ok: true,
    medication,
    schedule,
    state: {
      ...state,
      medications: [...state.medications, medication],
      schedules: [...state.schedules, schedule],
      reminders: nextReminders,
      lastUpdatedAt: timestamp,
    },
  };
}

export function setMedicationVerification(
  state: DawaiSunaoState,
  medicationId: string,
  verified: boolean
): DawaiSunaoState {
  const timestamp = nowIso();
  const todayKey = getTodayDateKey();

  const updatedMedications = state.medications.map((m) =>
    m.id === medicationId
      ? {
          ...m,
          verifiedByCaregiver: verified,
          verifiedAt: verified ? timestamp : undefined,
        }
      : m
  );

  const updatedSchedules = state.schedules.map((s) =>
    s.medicationId === medicationId ? { ...s, active: verified } : s
  );

  const nextReminders = [...state.reminders];
  if (verified) {
    for (const schedule of updatedSchedules) {
      if (schedule.medicationId !== medicationId || !schedule.active) continue;
      const existsToday = nextReminders.some(
        (r) => r.scheduleId === schedule.id && r.scheduledForDate === todayKey
      );
      if (!existsToday) {
        nextReminders.push({
          id: `rem-${schedule.id}-${todayKey}`,
          patientId: schedule.patientId,
          medicationId: schedule.medicationId,
          scheduleId: schedule.id,
          scheduledForDate: todayKey,
          scheduledTime: schedule.scheduledTime,
          status: 'scheduled',
          attemptCount: 0,
          updatedAt: timestamp,
        });
      }
    }
  }

  return {
    ...state,
    medications: updatedMedications,
    schedules: updatedSchedules,
    reminders: nextReminders,
    lastUpdatedAt: timestamp,
  };
}

export function initiateReminder(
  state: DawaiSunaoState,
  scheduleId: string,
  languageOverride?: SupportedLanguage
): ReminderInitiationResult {
  const schedule = state.schedules.find((s) => s.id === scheduleId);
  if (!schedule) {
    return { ok: false, error: 'Medication schedule not found.', state };
  }

  const medication = state.medications.find((m) => m.id === schedule.medicationId);
  if (!medication) {
    return { ok: false, error: 'Medication record not found.', state };
  }

  if (!medication.verifiedByCaregiver || !schedule.active) {
    return {
      ok: false,
      error: `Medication "${medication.name}" is unverified and cannot activate reminders until a caregiver verifies the prescription.`,
      state,
    };
  }

  const patient = state.patients.find((p) => p.id === schedule.patientId);
  if (!patient) {
    return { ok: false, error: 'Patient profile not found.', state };
  }

  const todayKey = getTodayDateKey();
  const timestamp = nowIso();
  const lang = languageOverride ?? patient.preferredLanguage;
  const spokenPrompt = buildReminderPrompt(patient, medication, lang);

  let targetReminder = state.reminders.find(
    (r) => r.scheduleId === schedule.id && r.scheduledForDate === todayKey
  );

  let updatedReminders: Reminder[];
  if (targetReminder) {
    targetReminder = {
      ...targetReminder,
      status: targetReminder.status === 'completed' ? 'completed' : 'ringing',
      assistantReply: spokenPrompt,
      updatedAt: timestamp,
    };
    updatedReminders = state.reminders.map((r) =>
      r.id === targetReminder!.id ? targetReminder! : r
    );
  } else {
    targetReminder = {
      id: `rem-${schedule.id}-${todayKey}`,
      patientId: patient.id,
      medicationId: medication.id,
      scheduleId: schedule.id,
      scheduledForDate: todayKey,
      scheduledTime: schedule.scheduledTime,
      status: 'ringing',
      attemptCount: 0,
      assistantReply: spokenPrompt,
      updatedAt: timestamp,
    };
    updatedReminders = [...state.reminders, targetReminder];
  }

  return {
    ok: true,
    reminder: targetReminder,
    spokenPrompt,
    state: {
      ...state,
      reminders: updatedReminders,
      lastUpdatedAt: timestamp,
    },
  };
}

export function processVoiceResponse(
  state: DawaiSunaoState,
  params: {
    reminderId: string;
    utterance: string;
    languageHint?: SupportedLanguage;
  }
): VoiceResponseOutcome {
  const reminder = state.reminders.find((r) => r.id === params.reminderId);
  if (!reminder) {
    throw new Error(`Reminder ${params.reminderId} not found.`);
  }
  const patient = state.patients.find((p) => p.id === reminder.patientId);
  const medication = state.medications.find((m) => m.id === reminder.medicationId);
  const schedule = state.schedules.find((s) => s.id === reminder.scheduleId);

  if (!patient || !medication || !schedule) {
    throw new Error('Missing patient, medication, or schedule reference for reminder.');
  }

  if (!medication.verifiedByCaregiver) {
    throw new Error('Cannot process reminder for an unverified medication.');
  }

  const language = params.languageHint ?? patient.preferredLanguage;
  const classification = classifyIntent(params.utterance, language);
  const timestamp = nowIso();
  const greeting = patient.preferredGreetingName || patient.name;

  // Duplicate confirmation guard for TAKEN
  if (classification.intent === 'TAKEN') {
    const existingTaken = state.adherenceEvents.find(
      (evt) =>
        evt.status === 'TAKEN' &&
        (evt.reminderId === reminder.id ||
          (evt.scheduleId === reminder.scheduleId &&
            evt.scheduledForDate === reminder.scheduledForDate))
    );

    if (existingTaken) {
      const reply = buildAssistantReply('TAKEN', patient, medication, language, reminder.attemptCount);
      const updatedReminder: Reminder = {
        ...reminder,
        status: 'completed',
        classifiedIntent: 'TAKEN',
        transcript: params.utterance,
        assistantReply: reply,
        updatedAt: timestamp,
      };
      return {
        state: {
          ...state,
          reminders: state.reminders.map((r) => (r.id === reminder.id ? updatedReminder : r)),
          lastUpdatedAt: timestamp,
        },
        classification,
        assistantReply: reply,
        reminder: updatedReminder,
        adherenceEvent: existingTaken,
        isDuplicateConfirmation: true,
        escalationTriggered: false,
      };
    }

    const event: AdherenceEvent = {
      id: createStableId('evt'),
      patientId: patient.id,
      medicationId: medication.id,
      scheduleId: schedule.id,
      reminderId: reminder.id,
      scheduledForDate: reminder.scheduledForDate,
      intent: 'TAKEN',
      status: 'TAKEN',
      rawUtterance: params.utterance,
      detectedLanguage: classification.detectedLanguage,
      matchedKeywords: classification.matchedKeywords,
      note: `Confirmed ${medication.name} (${medication.dosage})`,
      recordedAt: timestamp,
    };

    const reply = buildAssistantReply('TAKEN', patient, medication, language, reminder.attemptCount + 1);

    const updatedReminder: Reminder = {
      ...reminder,
      status: 'completed',
      attemptCount: Math.max(1, reminder.attemptCount),
      lastAttemptAt: timestamp,
      transcript: params.utterance,
      classifiedIntent: 'TAKEN',
      assistantReply: reply,
      updatedAt: timestamp,
    };

    const infoAlert: CaregiverAlert = {
      id: createStableId('alert'),
      patientId: patient.id,
      medicationId: medication.id,
      reminderId: reminder.id,
      priority: 'info',
      type: 'TAKEN_CONFIRMATION',
      title: `${medication.friendlyLabel} Confirmed`,
      message: `${greeting} confirmed taking ${medication.name} (${medication.dosage}) at ${formatTime12h(schedule.scheduledTime)}.`,
      caregiverPhone: patient.caregiverPhone,
      simulatedWhatsAppMessage: `[SIMULATED WHATSAPP] DawaiSunao: ${patient.name} (${greeting}) confirmed ${medication.name} (${medication.dosage}).`,
      isSimulatedChannel: true,
      acknowledged: false,
      createdAt: timestamp,
    };

    return {
      state: {
        ...state,
        reminders: state.reminders.map((r) => (r.id === reminder.id ? updatedReminder : r)),
        adherenceEvents: [event, ...state.adherenceEvents],
        alerts: [infoAlert, ...state.alerts],
        lastUpdatedAt: timestamp,
      },
      classification,
      assistantReply: reply,
      reminder: updatedReminder,
      adherenceEvent: event,
      alertCreated: infoAlert,
      isDuplicateConfirmation: false,
      escalationTriggered: false,
    };
  }

  // DELAYED: Record event & keep original schedule/dosage completely unchanged
  if (classification.intent === 'DELAYED') {
    const existingDelayed =
      reminder.status === 'delayed'
        ? state.adherenceEvents.find(
            (evt) => evt.status === 'DELAYED' && evt.reminderId === reminder.id
          )
        : undefined;

    if (existingDelayed) {
      const reply = buildAssistantReply('DELAYED', patient, medication, language, reminder.attemptCount);
      const updatedReminder: Reminder = {
        ...reminder,
        status: 'delayed',
        transcript: params.utterance,
        classifiedIntent: 'DELAYED',
        assistantReply: reply,
        updatedAt: timestamp,
      };
      return {
        state: {
          ...state,
          reminders: state.reminders.map((r) => (r.id === reminder.id ? updatedReminder : r)),
          lastUpdatedAt: timestamp,
        },
        classification,
        assistantReply: reply,
        reminder: updatedReminder,
        adherenceEvent: existingDelayed,
        isDuplicateConfirmation: true,
        escalationTriggered: false,
      };
    }

    const event: AdherenceEvent = {
      id: createStableId('evt'),
      patientId: patient.id,
      medicationId: medication.id,
      scheduleId: schedule.id,
      reminderId: reminder.id,
      scheduledForDate: reminder.scheduledForDate,
      intent: 'DELAYED',
      status: 'DELAYED',
      rawUtterance: params.utterance,
      detectedLanguage: classification.detectedLanguage,
      matchedKeywords: classification.matchedKeywords,
      note: `Senior requested delay. Original schedule (${schedule.scheduledTime}) and dosage (${medication.dosage}) preserved.`,
      recordedAt: timestamp,
    };

    const reply = buildAssistantReply('DELAYED', patient, medication, language, reminder.attemptCount + 1);
    const updatedReminder: Reminder = {
      ...reminder,
      status: 'delayed',
      attemptCount: Math.max(1, reminder.attemptCount),
      lastAttemptAt: timestamp,
      transcript: params.utterance,
      classifiedIntent: 'DELAYED',
      assistantReply: reply,
      updatedAt: timestamp,
    };

    const delayAlert: CaregiverAlert = {
      id: createStableId('alert'),
      patientId: patient.id,
      medicationId: medication.id,
      reminderId: reminder.id,
      priority: 'info',
      type: 'DELAYED_REMINDER',
      title: `${medication.friendlyLabel} Delayed`,
      message: `${greeting} said they will take ${medication.name} later ("${params.utterance}"). Prescribed schedule (${formatTime12h(schedule.scheduledTime)}) remains unchanged.`,
      caregiverPhone: patient.caregiverPhone,
      simulatedWhatsAppMessage: `[SIMULATED WHATSAPP] DawaiSunao: ${greeting} delayed ${medication.name}. Schedule unchanged at ${formatTime12h(schedule.scheduledTime)}.`,
      isSimulatedChannel: true,
      acknowledged: false,
      createdAt: timestamp,
    };

    return {
      state: {
        ...state,
        reminders: state.reminders.map((r) => (r.id === reminder.id ? updatedReminder : r)),
        adherenceEvents: [event, ...state.adherenceEvents],
        alerts: [delayAlert, ...state.alerts],
        lastUpdatedAt: timestamp,
      },
      classification,
      assistantReply: reply,
      reminder: updatedReminder,
      adherenceEvent: event,
      alertCreated: delayAlert,
      isDuplicateConfirmation: false,
      escalationTriggered: false,
    };
  }

  // HEALTH_CONCERN: Immediate critical caregiver alert + non-diagnostic guidance
  if (classification.intent === 'HEALTH_CONCERN') {
    const normalizedSymptom = params.utterance.trim().toLowerCase();
    const existingUnackConcernAlert = state.alerts.find(
      (a) =>
        a.type === 'HEALTH_CONCERN' &&
        a.reminderId === reminder.id &&
        !a.acknowledged &&
        (a.reportedSymptom ?? '').trim().toLowerCase() === normalizedSymptom
    );

    if (existingUnackConcernAlert) {
      const existingConcernEvent = state.adherenceEvents.find(
        (evt) => evt.status === 'HEALTH_CONCERN' && evt.reminderId === reminder.id
      );
      const reply = buildAssistantReply(
        'HEALTH_CONCERN',
        patient,
        medication,
        language,
        reminder.attemptCount
      );
      return {
        state: {
          ...state,
          lastUpdatedAt: timestamp,
        },
        classification,
        assistantReply: reply,
        reminder,
        adherenceEvent: existingConcernEvent,
        isDuplicateConfirmation: true,
        escalationTriggered: true,
      };
    }

    const event: AdherenceEvent = {
      id: createStableId('evt'),
      patientId: patient.id,
      medicationId: medication.id,
      scheduleId: schedule.id,
      reminderId: reminder.id,
      scheduledForDate: reminder.scheduledForDate,
      intent: 'HEALTH_CONCERN',
      status: 'HEALTH_CONCERN',
      rawUtterance: params.utterance,
      detectedLanguage: classification.detectedLanguage,
      matchedKeywords: classification.matchedKeywords,
      note: `Health concern reported during ${medication.name} reminder: "${params.utterance}"`,
      recordedAt: timestamp,
    };

    const reply = buildAssistantReply('HEALTH_CONCERN', patient, medication, language, reminder.attemptCount + 1);
    const updatedReminder: Reminder = {
      ...reminder,
      status: 'escalated',
      attemptCount: Math.max(1, reminder.attemptCount),
      lastAttemptAt: timestamp,
      transcript: params.utterance,
      classifiedIntent: 'HEALTH_CONCERN',
      assistantReply: reply,
      updatedAt: timestamp,
    };

    const urgentAlert: CaregiverAlert = {
      id: createStableId('alert'),
      patientId: patient.id,
      medicationId: medication.id,
      reminderId: reminder.id,
      priority: 'critical',
      type: 'HEALTH_CONCERN',
      title: `URGENT: Health Concern Reported by ${greeting}`,
      message: `${greeting} reported a symptom during their ${medication.name} check-in: "${params.utterance}".`,
      reportedSymptom: params.utterance,
      medicalGuidance: NON_DIAGNOSTIC_MEDICAL_GUIDANCE,
      caregiverPhone: patient.caregiverPhone,
      simulatedWhatsAppMessage: `[SIMULATED WHATSAPP - PRIORITY ALERT] DawaiSunao: ${patient.name} (${greeting}) reported "${params.utterance}" during ${medication.name} reminder. Please call ${patient.caregiverName} / check immediately.`,
      isSimulatedChannel: true,
      acknowledged: false,
      createdAt: timestamp,
    };

    return {
      state: {
        ...state,
        reminders: state.reminders.map((r) => (r.id === reminder.id ? updatedReminder : r)),
        adherenceEvents: [event, ...state.adherenceEvents],
        alerts: [urgentAlert, ...state.alerts],
        lastUpdatedAt: timestamp,
      },
      classification,
      assistantReply: reply,
      reminder: updatedReminder,
      adherenceEvent: event,
      alertCreated: urgentAlert,
      isDuplicateConfirmation: false,
      escalationTriggered: true,
    };
  }

  // UNCONFIRMED (ambiguous or silent/no response): escalate after 2 unsuccessful attempts
  const existingMissedAlert =
    reminder.status === 'escalated'
      ? state.alerts.find(
          (a) => a.type === 'MISSED_AFTER_CALLBACKS' && a.reminderId === reminder.id && !a.acknowledged
        )
      : undefined;

  if (existingMissedAlert) {
    const existingMissedEvent = state.adherenceEvents.find(
      (evt) => evt.status === 'MISSED' && evt.reminderId === reminder.id
    );
    const reply = buildAssistantReply(
      'UNCONFIRMED',
      patient,
      medication,
      language,
      reminder.attemptCount
    );
    return {
      state: {
        ...state,
        lastUpdatedAt: timestamp,
      },
      classification,
      assistantReply: reply,
      reminder,
      adherenceEvent: existingMissedEvent,
      isDuplicateConfirmation: true,
      escalationTriggered: true,
    };
  }

  const nextAttempts = reminder.attemptCount + 1;
  const reply = buildAssistantReply('UNCONFIRMED', patient, medication, language, nextAttempts);

  if (nextAttempts >= 2) {
    const missedEvent: AdherenceEvent = {
      id: createStableId('evt'),
      patientId: patient.id,
      medicationId: medication.id,
      scheduleId: schedule.id,
      reminderId: reminder.id,
      scheduledForDate: reminder.scheduledForDate,
      intent: 'UNCONFIRMED',
      status: 'MISSED',
      rawUtterance: params.utterance || '[No response]',
      detectedLanguage: classification.detectedLanguage,
      matchedKeywords: classification.matchedKeywords,
      note: 'No confirmation received after 2 callback attempts; escalated to caregiver.',
      recordedAt: timestamp,
    };

    const escalationAlert: CaregiverAlert = {
      id: createStableId('alert'),
      patientId: patient.id,
      medicationId: medication.id,
      reminderId: reminder.id,
      priority: 'high',
      type: 'MISSED_AFTER_CALLBACKS',
      title: `Missed Dose Escalation: ${medication.friendlyLabel}`,
      message: `${greeting} did not confirm ${medication.name} (${formatTime12h(schedule.scheduledTime)}) after 2 simulated callback attempts.`,
      medicalGuidance:
        'Please call or check on your loved one to confirm whether they took this dose safely.',
      caregiverPhone: patient.caregiverPhone,
      simulatedWhatsAppMessage: `[SIMULATED WHATSAPP - ESCALATION] DawaiSunao: ${patient.name} (${greeting}) did not respond after 2 callback attempts for ${medication.name} (${formatTime12h(schedule.scheduledTime)}).`,
      isSimulatedChannel: true,
      acknowledged: false,
      createdAt: timestamp,
    };

    const updatedReminder: Reminder = {
      ...reminder,
      status: 'escalated',
      attemptCount: nextAttempts,
      lastAttemptAt: timestamp,
      transcript: params.utterance || '[No response]',
      classifiedIntent: 'UNCONFIRMED',
      assistantReply: reply,
      updatedAt: timestamp,
    };

    return {
      state: {
        ...state,
        reminders: state.reminders.map((r) => (r.id === reminder.id ? updatedReminder : r)),
        adherenceEvents: [missedEvent, ...state.adherenceEvents],
        alerts: [escalationAlert, ...state.alerts],
        lastUpdatedAt: timestamp,
      },
      classification,
      assistantReply: reply,
      reminder: updatedReminder,
      adherenceEvent: missedEvent,
      alertCreated: escalationAlert,
      isDuplicateConfirmation: false,
      escalationTriggered: true,
    };
  }

  const retryReminder: Reminder = {
    ...reminder,
    status: 'awaiting_response',
    attemptCount: nextAttempts,
    lastAttemptAt: timestamp,
    transcript: params.utterance || '[No response]',
    classifiedIntent: 'UNCONFIRMED',
    assistantReply: reply,
    updatedAt: timestamp,
  };

  return {
    state: {
      ...state,
      reminders: state.reminders.map((r) => (r.id === reminder.id ? retryReminder : r)),
      lastUpdatedAt: timestamp,
    },
    classification,
    assistantReply: reply,
    reminder: retryReminder,
    isDuplicateConfirmation: false,
    escalationTriggered: false,
  };
}

export function simulateNoResponseAttempt(
  state: DawaiSunaoState,
  reminderId: string,
  languageHint?: SupportedLanguage
): VoiceResponseOutcome {
  return processVoiceResponse(state, {
    reminderId,
    utterance: '',
    languageHint,
  });
}

export function endSimulatedReminder(
  state: DawaiSunaoState,
  reminderId: string
): DawaiSunaoState {
  const timestamp = nowIso();
  return {
    ...state,
    reminders: state.reminders.map((r) => {
      if (r.id !== reminderId || r.status !== 'ringing') return r;
      return {
        ...r,
        status: r.attemptCount > 0 ? 'awaiting_response' : 'scheduled',
        updatedAt: timestamp,
      };
    }),
    lastUpdatedAt: timestamp,
  };
}

export function acknowledgeAlert(state: DawaiSunaoState, alertId: string): DawaiSunaoState {
  const timestamp = nowIso();
  return {
    ...state,
    alerts: state.alerts.map((a) => (a.id === alertId ? { ...a, acknowledged: true } : a)),
    lastUpdatedAt: timestamp,
  };
}

export interface DashboardMetrics {
  totalActiveDoses: number;
  takenCount: number;
  delayedCount: number;
  pendingCount: number;
  missedOrEscalatedCount: number;
  adherencePercentage: number;
  unacknowledgedCriticalCount: number;
  unacknowledgedTotalCount: number;
}

export function computeDashboardMetrics(
  state: DawaiSunaoState,
  patientId: string
): DashboardMetrics {
  const todayKey = getTodayDateKey();
  const activeSchedules = state.schedules.filter((s) => s.patientId === patientId && s.active);
  const todayReminders = state.reminders.filter(
    (r) =>
      r.patientId === patientId &&
      r.scheduledForDate === todayKey &&
      activeSchedules.some((s) => s.id === r.scheduleId)
  );

  let takenCount = 0;
  let delayedCount = 0;
  let pendingCount = 0;
  let missedOrEscalatedCount = 0;

  for (const sched of activeSchedules) {
    const rem = todayReminders.find((r) => r.scheduleId === sched.id);
    if (!rem || rem.status === 'scheduled' || rem.status === 'ringing' || rem.status === 'awaiting_response') {
      pendingCount += 1;
    } else if (rem.status === 'completed') {
      takenCount += 1;
    } else if (rem.status === 'delayed') {
      delayedCount += 1;
    } else {
      missedOrEscalatedCount += 1;
    }
  }

  const totalActiveDoses = activeSchedules.length;
  const adherencePercentage =
    totalActiveDoses > 0 ? Math.round((takenCount / totalActiveDoses) * 100) : 0;

  const patientAlerts = state.alerts.filter((a) => a.patientId === patientId);
  const unacknowledgedCriticalCount = patientAlerts.filter(
    (a) => !a.acknowledged && (a.priority === 'critical' || a.priority === 'high')
  ).length;
  const unacknowledgedTotalCount = patientAlerts.filter((a) => !a.acknowledged).length;

  return {
    totalActiveDoses,
    takenCount,
    delayedCount,
    pendingCount,
    missedOrEscalatedCount,
    adherencePercentage,
    unacknowledgedCriticalCount,
    unacknowledgedTotalCount,
  };
}
