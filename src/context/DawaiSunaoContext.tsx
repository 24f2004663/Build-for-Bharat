'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DawaiSunaoState, Patient, SupportedLanguage } from '@/types/domain';
import { createSeedState } from '@/lib/seedData';
import { loadState, resetDemoState, saveState } from '@/lib/storage';
import {
  acknowledgeAlert as engineAcknowledgeAlert,
  addMedicationWithSchedule as engineAddMedication,
  AddMedicationInput,
  computeDashboardMetrics,
  createPatient as engineCreatePatient,
  CreatePatientInput,
  DashboardMetrics,
  endSimulatedReminder as engineEndSimulatedReminder,
  initiateReminder as engineInitiateReminder,
  processVoiceResponse as engineProcessVoiceResponse,
  ReminderInitiationResult,
  setMedicationVerification as engineSetVerification,
  simulateNoResponseAttempt as engineSimulateNoResponse,
  updatePatientLanguage as engineUpdateLanguage,
  VoiceResponseOutcome,
} from '@/lib/adherenceEngine';

interface DawaiSunaoContextValue {
  state: DawaiSunaoState;
  hydrated: boolean;
  activePatient: Patient;
  metrics: DashboardMetrics;
  selectPatient: (patientId: string) => void;
  setPatientLanguage: (language: SupportedLanguage) => void;
  createPatient: (input: CreatePatientInput) => { ok: boolean; errors?: string[]; patient?: Patient };
  addMedication: (input: AddMedicationInput) => { ok: boolean; errors?: string[] };
  toggleMedicationVerification: (medicationId: string, verified: boolean) => void;
  startSimulatedReminder: (
    scheduleId: string,
    languageOverride?: SupportedLanguage
  ) => ReminderInitiationResult;
  endSimulatedCall: (reminderId: string) => void;
  submitVoiceResponse: (params: {
    reminderId: string;
    utterance: string;
    languageHint?: SupportedLanguage;
  }) => VoiceResponseOutcome;
  simulateNoResponse: (
    reminderId: string,
    languageHint?: SupportedLanguage
  ) => VoiceResponseOutcome;
  acknowledgeAlert: (alertId: string) => void;
  resetDemo: () => void;
}

const DawaiSunaoContext = createContext<DawaiSunaoContextValue | null>(null);

export function DawaiSunaoProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<DawaiSunaoState>(() => createSeedState());
  const [hydrated, setHydrated] = useState(false);
  const stateRef = useRef<DawaiSunaoState>(state);

  const commitState = useCallback((next: DawaiSunaoState) => {
    stateRef.current = next;
    saveState(next);
    setState(next);
  }, []);

  useEffect(() => {
    const loaded = loadState();
    stateRef.current = loaded;
    setState(loaded);
    setHydrated(true);
  }, []);

  const activePatient = useMemo(() => {
    return state.patients.find((p) => p.id === state.activePatientId) ?? state.patients[0];
  }, [state.patients, state.activePatientId]);

  const metrics = useMemo(
    () => computeDashboardMetrics(state, activePatient.id),
    [state, activePatient.id]
  );

  const selectPatient = useCallback(
    (patientId: string) => {
      const next = {
        ...stateRef.current,
        activePatientId: patientId,
      };
      commitState(next);
    },
    [commitState]
  );

  const setPatientLanguage = useCallback(
    (language: SupportedLanguage) => {
      const curr = stateRef.current;
      commitState(engineUpdateLanguage(curr, curr.activePatientId, language));
    },
    [commitState]
  );

  const createPatient = useCallback(
    (input: CreatePatientInput) => {
      const result = engineCreatePatient(stateRef.current, input);
      if (result.ok) {
        commitState(result.state);
      }
      return { ok: result.ok, errors: result.errors, patient: result.patient };
    },
    [commitState]
  );

  const addMedication = useCallback(
    (input: AddMedicationInput) => {
      const result = engineAddMedication(stateRef.current, input);
      if (result.ok) {
        commitState(result.state);
      }
      return { ok: result.ok, errors: result.errors };
    },
    [commitState]
  );

  const toggleMedicationVerification = useCallback(
    (medicationId: string, verified: boolean) => {
      commitState(engineSetVerification(stateRef.current, medicationId, verified));
    },
    [commitState]
  );

  const startSimulatedReminder = useCallback(
    (scheduleId: string, languageOverride?: SupportedLanguage): ReminderInitiationResult => {
      const result = engineInitiateReminder(stateRef.current, scheduleId, languageOverride);
      if (result.ok) {
        commitState(result.state);
      }
      return result;
    },
    [commitState]
  );

  const endSimulatedCall = useCallback(
    (reminderId: string) => {
      commitState(engineEndSimulatedReminder(stateRef.current, reminderId));
    },
    [commitState]
  );

  const submitVoiceResponse = useCallback(
    (params: {
      reminderId: string;
      utterance: string;
      languageHint?: SupportedLanguage;
    }): VoiceResponseOutcome => {
      const outcome = engineProcessVoiceResponse(stateRef.current, params);
      commitState(outcome.state);
      return outcome;
    },
    [commitState]
  );

  const simulateNoResponse = useCallback(
    (reminderId: string, languageHint?: SupportedLanguage): VoiceResponseOutcome => {
      const outcome = engineSimulateNoResponse(stateRef.current, reminderId, languageHint);
      commitState(outcome.state);
      return outcome;
    },
    [commitState]
  );

  const acknowledgeAlert = useCallback(
    (alertId: string) => {
      commitState(engineAcknowledgeAlert(stateRef.current, alertId));
    },
    [commitState]
  );

  const resetDemo = useCallback(() => {
    const fresh = resetDemoState();
    stateRef.current = fresh;
    setState(fresh);
  }, []);

  const value: DawaiSunaoContextValue = {
    state,
    hydrated,
    activePatient,
    metrics,
    selectPatient,
    setPatientLanguage,
    createPatient,
    addMedication,
    toggleMedicationVerification,
    startSimulatedReminder,
    endSimulatedCall,
    submitVoiceResponse,
    simulateNoResponse,
    acknowledgeAlert,
    resetDemo,
  };

  return <DawaiSunaoContext.Provider value={value}>{children}</DawaiSunaoContext.Provider>;
}

export function useDawaiSunao(): DawaiSunaoContextValue {
  const ctx = useContext(DawaiSunaoContext);
  if (!ctx) {
    throw new Error('useDawaiSunao must be used inside a DawaiSunaoProvider.');
  }
  return ctx;
}
