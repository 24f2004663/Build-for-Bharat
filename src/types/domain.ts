export type SupportedLanguage = 'hi-IN' | 'ta-IN' | 'en-IN';

export type MealRelation = 'before_food' | 'after_food' | 'no_meal_relation';

export type IntentType = 'TAKEN' | 'DELAYED' | 'HEALTH_CONCERN' | 'UNCONFIRMED';

export type ReminderStatus =
  | 'scheduled'
  | 'ringing'
  | 'awaiting_response'
  | 'completed'
  | 'delayed'
  | 'escalated'
  | 'missed';

export type AdherenceStatus = 'TAKEN' | 'DELAYED' | 'HEALTH_CONCERN' | 'MISSED';

export type AlertPriority = 'critical' | 'high' | 'info';

export type AlertType =
  | 'HEALTH_CONCERN'
  | 'MISSED_AFTER_CALLBACKS'
  | 'DELAYED_REMINDER'
  | 'TAKEN_CONFIRMATION';

export interface Patient {
  id: string;
  name: string;
  preferredGreetingName: string;
  age: number;
  preferredLanguage: SupportedLanguage;
  caregiverName: string;
  caregiverPhone: string;
  conditionsSummary?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Medication {
  id: string;
  patientId: string;
  name: string;
  friendlyLabel: string;
  dosage: string;
  visualDescription: string;
  mealRelation: MealRelation;
  verifiedByCaregiver: boolean;
  verifiedAt?: string;
  verificationNote?: string;
  createdAt: string;
}

export interface MedicationSchedule {
  id: string;
  patientId: string;
  medicationId: string;
  scheduledTime: string; // HH:mm 24-hour format
  timezone: string;
  active: boolean; // Must be true ONLY when medication.verifiedByCaregiver === true
  createdAt: string;
}

export interface Reminder {
  id: string;
  patientId: string;
  medicationId: string;
  scheduleId: string;
  scheduledForDate: string; // YYYY-MM-DD
  scheduledTime: string; // HH:mm
  status: ReminderStatus;
  attemptCount: number;
  lastAttemptAt?: string;
  transcript?: string;
  classifiedIntent?: IntentType;
  assistantReply?: string;
  updatedAt: string;
}

export interface AdherenceEvent {
  id: string;
  patientId: string;
  medicationId: string;
  scheduleId: string;
  reminderId: string;
  scheduledForDate: string; // YYYY-MM-DD
  intent: IntentType;
  status: AdherenceStatus;
  rawUtterance: string;
  detectedLanguage: SupportedLanguage | 'hinglish' | 'unknown';
  matchedKeywords: string[];
  note: string;
  recordedAt: string;
}

export interface CaregiverAlert {
  id: string;
  patientId: string;
  medicationId?: string;
  reminderId?: string;
  priority: AlertPriority;
  type: AlertType;
  title: string;
  message: string;
  reportedSymptom?: string;
  medicalGuidance?: string;
  caregiverPhone?: string;
  simulatedWhatsAppMessage: string;
  isSimulatedChannel: true;
  acknowledged: boolean;
  createdAt: string;
}

export interface DawaiSunaoState {
  version: number;
  activePatientId: string;
  patients: Patient[];
  medications: Medication[];
  schedules: MedicationSchedule[];
  reminders: Reminder[];
  adherenceEvents: AdherenceEvent[];
  alerts: CaregiverAlert[];
  lastUpdatedAt: string;
}

export interface IntentClassificationResult {
  intent: IntentType;
  confidence: 'high' | 'medium' | 'low';
  detectedLanguage: SupportedLanguage | 'hinglish' | 'unknown';
  matchedKeywords: string[];
  overrideApplied?: 'HEALTH_CONCERN_PRECEDENCE' | 'DELAYED_PRECEDENCE' | 'NEGATION_GUARD';
  reason: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}
