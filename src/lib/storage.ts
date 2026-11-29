import {
  AdherenceEvent,
  CaregiverAlert,
  DawaiSunaoState,
  Medication,
  MedicationSchedule,
  Patient,
  Reminder,
} from '@/types/domain';
import { createSeedState, STATE_SCHEMA_VERSION } from './seedData';
import { getTodayDateKey, isValidTime24, nowIso } from './dateUtils';

export const STORAGE_KEY = 'dawaisunao_state_v1';

function isNonEmptyString(val: unknown): val is string {
  return typeof val === 'string' && val.trim().length > 0;
}

function dedupeValidById<T extends { id?: unknown }>(
  items: unknown[],
  isValid: (item: T) => boolean
): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const rawItem of items) {
    if (!rawItem || typeof rawItem !== 'object') continue;
    const item = rawItem as T;
    if (!isNonEmptyString(item.id)) continue;
    if (seen.has(item.id)) continue;
    if (!isValid(item)) continue;
    seen.add(item.id);
    result.push(item);
  }
  return result;
}

/**
 * Normalizes loaded state so safety invariants always hold:
 * - Corrupted records and duplicate IDs are filtered safely.
 * - Unverified medications can never have active schedules.
 * - Active schedules for today always have a corresponding reminder entry.
 */
export function sanitizeState(raw: DawaiSunaoState): DawaiSunaoState {
  const validPatients = dedupeValidById<Patient>(
    Array.isArray(raw.patients) ? raw.patients : [],
    (p) =>
      isNonEmptyString(p.name) &&
      isNonEmptyString(p.preferredGreetingName) &&
      isNonEmptyString(p.caregiverName) &&
      isNonEmptyString(p.caregiverPhone)
  );

  if (validPatients.length === 0) {
    return createSeedState();
  }

  const patientIds = new Set(validPatients.map((p) => p.id));

  const validMedications = dedupeValidById<Medication>(
    Array.isArray(raw.medications) ? raw.medications : [],
    (m) =>
      isNonEmptyString(m.patientId) &&
      patientIds.has(m.patientId) &&
      isNonEmptyString(m.name) &&
      isNonEmptyString(m.dosage)
  ).map((m) => ({
    ...m,
    friendlyLabel: isNonEmptyString(m.friendlyLabel) ? m.friendlyLabel : m.name,
    visualDescription: isNonEmptyString(m.visualDescription)
      ? m.visualDescription
      : 'Caregiver visual verification pending',
    verifiedByCaregiver: m.verifiedByCaregiver === true,
  }));

  const medById = new Map(validMedications.map((m) => [m.id, m]));
  const todayKey = getTodayDateKey();

  const validSchedules = dedupeValidById<MedicationSchedule>(
    Array.isArray(raw.schedules) ? raw.schedules : [],
    (s) =>
      isNonEmptyString(s.patientId) &&
      patientIds.has(s.patientId) &&
      isNonEmptyString(s.medicationId) &&
      medById.has(s.medicationId) &&
      isValidTime24(String(s.scheduledTime ?? ''))
  ).map((schedule) => {
    const med = medById.get(schedule.medicationId);
    const isMedValid =
      Boolean(med) &&
      med!.verifiedByCaregiver === true &&
      med!.name.trim().length > 0 &&
      med!.dosage.trim().length > 0 &&
      isValidTime24(schedule.scheduledTime);

    return {
      ...schedule,
      active: isMedValid ? schedule.active === true : false,
    };
  });

  const scheduleIds = new Set(validSchedules.map((s) => s.id));

  const validReminders = dedupeValidById<Reminder>(
    Array.isArray(raw.reminders) ? raw.reminders : [],
    (r) =>
      isNonEmptyString(r.patientId) &&
      patientIds.has(r.patientId) &&
      isNonEmptyString(r.medicationId) &&
      medById.has(r.medicationId) &&
      isNonEmptyString(r.scheduleId) &&
      scheduleIds.has(r.scheduleId) &&
      isNonEmptyString(r.scheduledForDate)
  ).map((r) => ({
    ...r,
    attemptCount: Number.isFinite(r.attemptCount) && r.attemptCount >= 0 ? r.attemptCount : 0,
  }));

  for (const schedule of validSchedules) {
    if (!schedule.active) continue;
    const med = medById.get(schedule.medicationId);
    if (!med || !med.verifiedByCaregiver) continue;

    const existingToday = validReminders.find(
      (r) => r.scheduleId === schedule.id && r.scheduledForDate === todayKey
    );
    if (!existingToday) {
      validReminders.push({
        id: `rem-${schedule.id}-${todayKey}`,
        patientId: schedule.patientId,
        medicationId: schedule.medicationId,
        scheduleId: schedule.id,
        scheduledForDate: todayKey,
        scheduledTime: schedule.scheduledTime,
        status: 'scheduled',
        attemptCount: 0,
        updatedAt: nowIso(),
      });
    }
  }

  const validEvents = dedupeValidById<AdherenceEvent>(
    Array.isArray(raw.adherenceEvents) ? raw.adherenceEvents : [],
    (e) =>
      isNonEmptyString(e.patientId) &&
      patientIds.has(e.patientId) &&
      isNonEmptyString(e.medicationId)
  );

  const validAlerts = dedupeValidById<CaregiverAlert>(
    Array.isArray(raw.alerts) ? raw.alerts : [],
    (a) =>
      isNonEmptyString(a.patientId) &&
      patientIds.has(a.patientId) &&
      isNonEmptyString(a.title) &&
      isNonEmptyString(a.message)
  ).map((a) => ({
    ...a,
    isSimulatedChannel: true as const,
  }));

  const activePatientExists = validPatients.some((p) => p.id === raw.activePatientId);

  return {
    version: STATE_SCHEMA_VERSION,
    activePatientId: activePatientExists ? raw.activePatientId : validPatients[0].id,
    patients: validPatients,
    medications: validMedications,
    schedules: validSchedules,
    reminders: validReminders,
    adherenceEvents: validEvents,
    alerts: validAlerts,
    lastUpdatedAt: isNonEmptyString(raw.lastUpdatedAt) ? raw.lastUpdatedAt : nowIso(),
  };
}

export function loadState(): DawaiSunaoState {
  if (typeof window === 'undefined') {
    return createSeedState();
  }

  try {
    const storage = window.localStorage;
    if (!storage) {
      return createSeedState();
    }

    const rawJson = storage.getItem(STORAGE_KEY);
    if (!rawJson) {
      const seed = createSeedState();
      saveState(seed);
      return seed;
    }

    const parsed = JSON.parse(rawJson) as Partial<DawaiSunaoState>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray(parsed.patients) ||
      parsed.patients.length === 0 ||
      !Array.isArray(parsed.medications) ||
      !Array.isArray(parsed.schedules) ||
      !Array.isArray(parsed.reminders) ||
      !Array.isArray(parsed.adherenceEvents) ||
      !Array.isArray(parsed.alerts)
    ) {
      const seed = createSeedState();
      saveState(seed);
      return seed;
    }

    const normalized = sanitizeState({
      version: parsed.version ?? STATE_SCHEMA_VERSION,
      activePatientId: parsed.activePatientId ?? '',
      patients: parsed.patients,
      medications: parsed.medications,
      schedules: parsed.schedules,
      reminders: parsed.reminders,
      adherenceEvents: parsed.adherenceEvents,
      alerts: parsed.alerts,
      lastUpdatedAt: parsed.lastUpdatedAt ?? nowIso(),
    });

    return normalized;
  } catch {
    const seed = createSeedState();
    saveState(seed);
    return seed;
  }
}

export function saveState(state: DawaiSunaoState): void {
  if (typeof window === 'undefined') return;
  try {
    const storage = window.localStorage;
    if (!storage) return;
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota or storage restriction errors safely in restricted environments
  }
}

export function resetDemoState(): DawaiSunaoState {
  const fresh = createSeedState();
  saveState(fresh);
  return fresh;
}
