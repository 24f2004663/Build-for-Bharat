'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Mic,
  MicOff,
  Phone,
  PhoneCall,
  PhoneMissed,
  PhoneOff,
  Send,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useDawaiSunao } from '@/context/DawaiSunaoContext';
import {
  IntentClassificationResult,
  SupportedLanguage,
} from '@/types/domain';
import { formatIsoTimestamp, formatTime12h, getTodayDateKey } from '@/lib/dateUtils';
import { buildReminderPrompt } from '@/lib/adherenceEngine';
import {
  detectSpeechCapabilities,
  speakSlowly,
  SpeechCapabilities,
  startSpeechRecognition,
  stopSpeaking,
} from '@/lib/speechService';
import { LANGUAGE_META, mealRelationLabel } from '@/lib/uiLabels';

const QUICK_FALLBACK_BUTTONS: Record<
  SupportedLanguage,
  {
    takenLabel: string;
    takenUtterance: string;
    delayedLabel: string;
    delayedUtterance: string;
    concernLabel: string;
    concernUtterance: string;
  }
> = {
  'en-IN': {
    takenLabel: 'Yes, I took it',
    takenUtterance: 'Yes, I have taken it',
    delayedLabel: 'I will take it later',
    delayedUtterance: 'I will take it later',
    concernLabel: 'I feel dizzy / pain',
    concernUtterance: 'I feel dizzy',
  },
  'hi-IN': {
    takenLabel: 'हाँ, दवाई ले ली',
    takenUtterance: 'Haan, le li.',
    delayedLabel: 'बाद में लूंगी',
    delayedUtterance: 'Baad mein loongi',
    concernLabel: 'चक्कर या दर्द हो रहा है',
    concernUtterance: 'Mujhe chakkar aa raha hai',
  },
  'ta-IN': {
    takenLabel: 'ஆமாம், சாப்பிட்டேன்',
    takenUtterance: 'சாப்பிட்டேன்',
    delayedLabel: 'பிறகு எடுத்துக்கொள்கிறேன்',
    delayedUtterance: 'பிறகு எடுத்துக்கொள்கிறேன்',
    concernLabel: 'தலை சுத்துது / வலி',
    concernUtterance: 'தலை சுத்துது',
  },
};

function SeniorVoiceContent() {
  const searchParams = useSearchParams();
  const requestedScheduleId = searchParams.get('scheduleId');

  const {
    state,
    activePatient,
    setPatientLanguage,
    startSimulatedReminder,
    endSimulatedCall,
    submitVoiceResponse,
    simulateNoResponse,
  } = useDawaiSunao();

  const todayKey = getTodayDateKey();

  const verifiedSchedules = useMemo(() => {
    const medMap = new Map(state.medications.map((m) => [m.id, m]));
    return state.schedules
      .filter((s) => s.patientId === activePatient.id && s.active)
      .map((schedule) => ({
        schedule,
        medication: medMap.get(schedule.medicationId),
      }))
      .filter((item) => Boolean(item.medication && item.medication.verifiedByCaregiver))
      .sort((a, b) => a.schedule.scheduledTime.localeCompare(b.schedule.scheduledTime));
  }, [state.schedules, state.medications, activePatient.id]);

  const defaultScheduleId = useMemo(() => {
    if (
      requestedScheduleId &&
      verifiedSchedules.some((item) => item.schedule.id === requestedScheduleId)
    ) {
      return requestedScheduleId;
    }
    const pendingItem = verifiedSchedules.find((item) => {
      const rem = state.reminders.find(
        (r) => r.scheduleId === item.schedule.id && r.scheduledForDate === todayKey
      );
      return !rem || rem.status === 'scheduled' || rem.status === 'awaiting_response';
    });
    return pendingItem?.schedule.id ?? verifiedSchedules[0]?.schedule.id ?? '';
  }, [requestedScheduleId, verifiedSchedules, state.reminders, todayKey]);

  const [selectedScheduleId, setSelectedScheduleId] = useState<string>(defaultScheduleId);

  useEffect(() => {
    if (!selectedScheduleId || !verifiedSchedules.some((v) => v.schedule.id === selectedScheduleId)) {
      setSelectedScheduleId(defaultScheduleId);
    }
  }, [defaultScheduleId, selectedScheduleId, verifiedSchedules]);

  useEffect(() => {
    if (
      requestedScheduleId &&
      verifiedSchedules.some((v) => v.schedule.id === requestedScheduleId)
    ) {
      setSelectedScheduleId(requestedScheduleId);
    }
  }, [requestedScheduleId, verifiedSchedules]);

  const selectedEntry = useMemo(
    () => verifiedSchedules.find((v) => v.schedule.id === selectedScheduleId),
    [verifiedSchedules, selectedScheduleId]
  );

  const activeReminder = useMemo(() => {
    if (!selectedEntry) return undefined;
    return state.reminders.find(
      (r) => r.scheduleId === selectedEntry.schedule.id && r.scheduledForDate === todayKey
    );
  }, [selectedEntry, state.reminders, todayKey]);

  const [callActive, setCallActive] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [manualInput, setManualInput] = useState('');
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [capabilities, setCapabilities] = useState<SpeechCapabilities>({
    recognitionSupported: false,
    synthesisSupported: false,
    availableVoiceLangs: [],
    hasNativeVoiceForLanguage: () => false,
  });

  const [lastResult, setLastResult] = useState<{
    transcript: string;
    classification: IntentClassificationResult;
    assistantReply: string;
    recordedAt?: string;
    medicineRef?: string;
    isDuplicateConfirmation: boolean;
    escalationTriggered: boolean;
    attemptCount: number;
  } | null>(null);

  const recognitionHandleRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    setCapabilities(detectSpeechCapabilities());
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      const handleVoices = () => setCapabilities(detectSpeechCapabilities());
      window.speechSynthesis.addEventListener?.('voiceschanged', handleVoices);
      return () => {
        window.speechSynthesis.removeEventListener?.('voiceschanged', handleVoices);
        stopSpeaking();
      };
    }
    return () => stopSpeaking();
  }, []);

  const currentLang = activePatient.preferredLanguage;
  const fallbackTexts = QUICK_FALLBACK_BUTTONS[currentLang];
  const hasNativeVoice = capabilities.hasNativeVoiceForLanguage(currentLang);

  const currentPromptText = useMemo(() => {
    if (!selectedEntry?.medication) return '';
    return buildReminderPrompt(activePatient, selectedEntry.medication, currentLang);
  }, [activePatient, selectedEntry, currentLang]);

  function ensureActiveReminderId(): string | null {
    if (!selectedEntry) return null;
    if (activeReminder && callActive) return activeReminder.id;
    const initiated = startSimulatedReminder(selectedEntry.schedule.id, currentLang);
    if (!initiated.ok || !initiated.reminder) {
      setSpeechError(initiated.error ?? 'Cannot start reminder for an unverified medicine.');
      return null;
    }
    setCallActive(true);
    return initiated.reminder.id;
  }

  function handleStartSimulatedCall() {
    if (!selectedEntry?.medication) return;
    setSpeechError(null);
    setLastResult(null);
    setInterimTranscript('');

    const initiated = startSimulatedReminder(selectedEntry.schedule.id, currentLang);
    if (!initiated.ok || !initiated.spokenPrompt) {
      setSpeechError(initiated.error ?? 'Unable to start reminder.');
      return;
    }

    setCallActive(true);
    speakSlowly(initiated.spokenPrompt, currentLang, {
      rate: 0.8,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: (msg) => {
        setIsSpeaking(false);
        setSpeechError(msg);
      },
    });
  }

  function handleEndSimulatedCall() {
    recognitionHandleRef.current?.stop();
    stopSpeaking();
    setIsListening(false);
    setIsSpeaking(false);
    setInterimTranscript('');
    setCallActive(false);
    if (activeReminder) {
      endSimulatedCall(activeReminder.id);
    }
  }

  function handleReplayPrompt() {
    if (!currentPromptText) return;
    setSpeechError(null);
    speakSlowly(currentPromptText, currentLang, {
      rate: 0.8,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: (msg) => {
        setIsSpeaking(false);
        setSpeechError(msg);
      },
    });
  }

  function processTranscript(utterance: string) {
    const reminderId = ensureActiveReminderId();
    if (!reminderId || !selectedEntry?.medication) return;

    const outcome = submitVoiceResponse({
      reminderId,
      utterance,
      languageHint: currentLang,
    });

    setLastResult({
      transcript: utterance,
      classification: outcome.classification,
      assistantReply: outcome.assistantReply,
      recordedAt: outcome.adherenceEvent?.recordedAt,
      medicineRef: `${selectedEntry.medication.name} (${selectedEntry.medication.dosage})`,
      isDuplicateConfirmation: outcome.isDuplicateConfirmation,
      escalationTriggered: outcome.escalationTriggered,
      attemptCount: outcome.reminder.attemptCount,
    });

    speakSlowly(outcome.assistantReply, currentLang, {
      rate: 0.8,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  }

  function handleSimulateNoResponse() {
    const reminderId = ensureActiveReminderId();
    if (!reminderId || !selectedEntry?.medication) return;
    setSpeechError(null);

    const outcome = simulateNoResponse(reminderId, currentLang);
    setLastResult({
      transcript: '[No spoken response detected]',
      classification: outcome.classification,
      assistantReply: outcome.assistantReply,
      recordedAt: outcome.adherenceEvent?.recordedAt,
      medicineRef: `${selectedEntry.medication.name} (${selectedEntry.medication.dosage})`,
      isDuplicateConfirmation: false,
      escalationTriggered: outcome.escalationTriggered,
      attemptCount: outcome.reminder.attemptCount,
    });

    speakSlowly(outcome.assistantReply, currentLang, {
      rate: 0.8,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  }

  function handleToggleMicrophone() {
    if (isListening) {
      recognitionHandleRef.current?.stop();
      setIsListening(false);
      return;
    }

    stopSpeaking();
    setIsSpeaking(false);
    setSpeechError(null);
    setInterimTranscript('');

    // Ensure a call session is started before listening
    ensureActiveReminderId();

    const handle = startSpeechRecognition({
      lang: currentLang,
      onStart: () => setIsListening(true),
      onInterim: (text) => setInterimTranscript(text),
      onFinal: (finalText) => {
        setIsListening(false);
        setInterimTranscript('');
        processTranscript(finalText);
      },
      onError: (friendlyMessage) => {
        setIsListening(false);
        setSpeechError(friendlyMessage);
      },
      onEnd: () => setIsListening(false),
    });

    recognitionHandleRef.current = handle;
  }

  function handleLanguageSwitch(lang: SupportedLanguage) {
    setPatientLanguage(lang);
    setSpeechError(null);
    if (callActive && selectedEntry?.medication) {
      const prompt = buildReminderPrompt(activePatient, selectedEntry.medication, lang);
      speakSlowly(prompt, lang, {
        rate: 0.8,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
        onError: () => setIsSpeaking(false),
      });
    }
  }

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!manualInput.trim()) return;
    const text = manualInput.trim();
    setManualInput('');
    processTranscript(text);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Top Bar: Large Accessible Language Switcher & Medicine Selector */}
      <section className="rounded-2xl border border-clinical-border bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-clinical-lavender">
              Senior Voice Assistant
            </p>
            <h1 className="text-2xl font-bold text-clinical-ink">
              Namaste, {activePatient.preferredGreetingName}
            </h1>
          </div>

          <div role="group" aria-label="Voice language selector" className="flex flex-wrap gap-2">
            {(['en-IN', 'hi-IN', 'ta-IN'] as SupportedLanguage[]).map((lang) => {
              const meta = LANGUAGE_META[lang];
              const active = currentLang === lang;
              return (
                <button
                  key={lang}
                  type="button"
                  onClick={() => handleLanguageSwitch(lang)}
                  className={`rounded-xl border-2 px-4 py-2.5 text-base font-bold transition-colors ${
                    active
                      ? 'border-clinical-blue bg-clinical-blue text-white shadow-sm'
                      : 'border-clinical-border bg-white text-clinical-ink hover:bg-slate-50'
                  }`}
                >
                  {meta.nativeLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Capability Notice when speech API or native voice is limited */}
        {(!capabilities.recognitionSupported || !hasNativeVoice) && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-clinical-amberSoft px-4 py-2.5 text-sm text-amber-950">
            {!capabilities.recognitionSupported
              ? 'Browser microphone recognition is unavailable in this browser. The large tap buttons and text simulator below work 100% reliably.'
              : `Your device may not have a native ${LANGUAGE_META[currentLang].label} TTS voice installed; DawaiSunao will use the closest available voice and show clear large text on screen.`}
          </div>
        )}
      </section>

      {/* Step 1-2: Select Scheduled Verified Medication & Start Simulated Call */}
      <section className="rounded-2xl border border-clinical-border bg-white p-5 shadow-sm">
        {verifiedSchedules.length === 0 ? (
          <div className="space-y-3 text-center py-6">
            <p className="text-lg font-semibold text-clinical-ink">
              No verified medicines are scheduled for {activePatient.preferredGreetingName}.
            </p>
            <Link
              href="/setup"
              className="inline-flex items-center rounded-xl bg-clinical-blue px-5 py-3 text-base font-semibold text-white"
            >
              Go to Medication Setup →
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex-1">
                <label
                  htmlFor="senior-med-select"
                  className="block text-sm font-bold text-clinical-ink"
                >
                  Select Verified Medicine Reminder
                </label>
                <select
                  id="senior-med-select"
                  value={selectedScheduleId}
                  onChange={(e) => {
                    setSelectedScheduleId(e.target.value);
                    setCallActive(false);
                    setLastResult(null);
                    setSpeechError(null);
                  }}
                  className="mt-1.5 w-full rounded-xl border-2 border-clinical-border bg-white px-4 py-3 text-base font-semibold text-clinical-ink focus:border-clinical-blue focus:outline-none"
                >
                  {verifiedSchedules.map(({ schedule, medication }) => (
                    <option key={schedule.id} value={schedule.id}>
                      {formatTime12h(schedule.scheduledTime)} — {medication!.friendlyLabel} (
                      {medication!.name})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleStartSimulatedCall}
                  className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-clinical-blue px-6 py-3.5 text-lg font-bold text-white shadow-sm hover:bg-blue-800 focus:outline-none focus:ring-4 focus:ring-blue-200"
                >
                  <PhoneCall className="h-5 w-5" aria-hidden="true" />
                  {callActive ? 'Restart Simulated Call' : 'Start Simulated Call'}
                </button>
                {callActive && (
                  <button
                    type="button"
                    onClick={handleEndSimulatedCall}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-5 py-3.5 text-lg font-bold text-clinical-ink shadow-sm hover:bg-slate-100 focus:outline-none focus:ring-4 focus:ring-slate-200"
                  >
                    <PhoneOff className="h-5 w-5 text-clinical-red" aria-hidden="true" />
                    End Simulated Call
                  </button>
                )}
              </div>
            </div>

            {/* Active Medication Visual Cue Card */}
            {selectedEntry?.medication && (
              <div className="rounded-2xl border-2 border-violet-200 bg-clinical-lavenderSoft/60 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-sm font-bold text-clinical-lavender shadow-sm">
                    <Clock className="h-4 w-4" aria-hidden="true" />
                    {formatTime12h(selectedEntry.schedule.scheduledTime)} ·{' '}
                    {mealRelationLabel(selectedEntry.medication.mealRelation)}
                  </span>
                  {callActive && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-clinical-greenSoft px-3 py-1 text-sm font-bold text-clinical-green">
                      <span className="h-2.5 w-2.5 rounded-full bg-clinical-green animate-pulse" />
                      Simulated Call Connected (0.8x Voice)
                    </span>
                  )}
                </div>

                <h2 className="mt-3 text-2xl font-bold text-clinical-ink">
                  {selectedEntry.medication.friendlyLabel} — {selectedEntry.medication.name}
                </h2>
                <p className="mt-1 text-lg font-medium text-slate-800">
                  Dose: <strong>{selectedEntry.medication.dosage}</strong> · Visual cue:{' '}
                  <span>{selectedEntry.medication.visualDescription}</span>
                </p>

                {/* Spoken Assistant Prompt Box */}
                <div className="mt-4 rounded-xl border border-violet-200 bg-white p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wide text-clinical-lavender">
                        DawaiSunao Assistant Says:
                      </p>
                      <p className="mt-1 text-xl font-semibold leading-relaxed text-clinical-ink">
                        &ldquo;{currentPromptText}&rdquo;
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-1.5">
                      <button
                        type="button"
                        onClick={handleReplayPrompt}
                        aria-label="Hear reminder aloud"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-clinical-border bg-slate-50 px-3 py-2 text-sm font-semibold text-clinical-ink hover:bg-slate-100"
                      >
                        <Volume2 className="h-4 w-4 text-clinical-blue" aria-hidden="true" />
                        Speak
                      </button>
                      {isSpeaking && (
                        <button
                          type="button"
                          onClick={() => {
                            stopSpeaking();
                            setIsSpeaking(false);
                          }}
                          aria-label="Stop speaking"
                          className="inline-flex items-center gap-1 rounded-lg border border-clinical-border bg-white px-2.5 py-2 text-sm font-semibold text-clinical-muted"
                        >
                          <VolumeX className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Large Accessible Microphone + Waveform + Fallback Tap Buttons */}
      {selectedEntry?.medication && (
        <section className="rounded-2xl border border-clinical-border bg-white p-6 shadow-sm">
          <div className="flex flex-col items-center text-center">
            <div className="relative flex items-center justify-center">
              {isListening && (
                <span
                  aria-hidden="true"
                  className="listening-ring absolute h-36 w-36 rounded-full bg-clinical-lavender/25"
                />
              )}
              <button
                type="button"
                onClick={handleToggleMicrophone}
                aria-label={isListening ? 'Stop listening' : 'Tap to speak your response'}
                className={`relative z-10 flex h-28 w-28 flex-col items-center justify-center rounded-full border-4 text-white shadow-lg transition-transform active:scale-95 focus:outline-none focus:ring-4 focus:ring-violet-200 ${
                  isListening
                    ? 'border-violet-300 bg-clinical-lavender'
                    : 'border-blue-200 bg-clinical-blue hover:bg-blue-800'
                }`}
              >
                {isListening ? (
                  <MicOff className="h-10 w-10" aria-hidden="true" />
                ) : (
                  <Mic className="h-10 w-10" aria-hidden="true" />
                )}
                <span className="mt-1 text-xs font-bold uppercase tracking-wider">
                  {isListening ? 'Listening' : 'Tap & Speak'}
                </span>
              </button>
            </div>

            {/* Simple Accessible Waveform / Status Indicator */}
            <div className="mt-4 flex h-6 items-center justify-center gap-1.5" aria-live="polite">
              {isListening ? (
                <>
                  {[0, 1, 2, 3, 4].map((bar) => (
                    <span
                      key={bar}
                      className="w-1.5 rounded-full bg-clinical-lavender animate-pulse"
                      style={{ height: `${12 + ((bar * 7) % 14)}px` }}
                    />
                  ))}
                  <span className="ml-2 text-base font-semibold text-clinical-lavender">
                    {interimTranscript
                      ? `Hearing: "${interimTranscript}"`
                      : `Listening in ${LANGUAGE_META[currentLang].label}...`}
                  </span>
                </>
              ) : (
                <span className="text-base font-medium text-clinical-muted">
                  Tap the microphone to answer, or tap a large button below.
                </span>
              )}
            </div>

            {speechError && (
              <div
                role="alert"
                className="mt-3 w-full max-w-xl rounded-xl border border-amber-300 bg-clinical-amberSoft px-4 py-2.5 text-sm font-medium text-amber-950"
              >
                {speechError}
              </div>
            )}

            {/* Ready-made Large Accessible Fallback Response Buttons */}
            <div className="mt-6 grid w-full grid-cols-1 gap-3 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => processTranscript(fallbackTexts.takenUtterance)}
                className="flex min-h-[76px] flex-col items-center justify-center rounded-2xl border-2 border-emerald-600 bg-clinical-green px-4 py-3 text-white shadow-sm hover:bg-emerald-800 focus:outline-none focus:ring-4 focus:ring-emerald-200"
              >
                <span className="text-lg font-bold">{fallbackTexts.takenLabel}</span>
                <span className="mt-0.5 text-xs text-white/95">
                  &ldquo;{fallbackTexts.takenUtterance}&rdquo;
                </span>
              </button>

              <button
                type="button"
                onClick={() => processTranscript(fallbackTexts.delayedUtterance)}
                className="flex min-h-[76px] flex-col items-center justify-center rounded-2xl border-2 border-amber-400 bg-clinical-amberSoft px-4 py-3 text-amber-950 shadow-sm hover:bg-amber-100 focus:outline-none focus:ring-4 focus:ring-amber-200"
              >
                <span className="text-lg font-bold">{fallbackTexts.delayedLabel}</span>
                <span className="mt-0.5 text-xs text-amber-900">
                  &ldquo;{fallbackTexts.delayedUtterance}&rdquo;
                </span>
              </button>

              <button
                type="button"
                onClick={() => processTranscript(fallbackTexts.concernUtterance)}
                className="flex min-h-[76px] flex-col items-center justify-center rounded-2xl border-2 border-red-600 bg-clinical-red px-4 py-3 text-white shadow-sm hover:bg-red-800 focus:outline-none focus:ring-4 focus:ring-red-200"
              >
                <span className="text-lg font-bold">{fallbackTexts.concernLabel}</span>
                <span className="mt-0.5 text-xs text-white/95">
                  &ldquo;{fallbackTexts.concernUtterance}&rdquo;
                </span>
              </button>
            </div>

            {/* Natural-Language Utterance Simulator Input (works even without mic) */}
            <form
              onSubmit={handleManualSubmit}
              className="mt-5 flex w-full flex-col gap-2 sm:flex-row"
            >
              <label htmlFor="manual-utterance" className="sr-only">
                Type or test a spoken response in Hindi, Tamil, English, or Hinglish
              </label>
              <input
                id="manual-utterance"
                type="text"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder='Test natural phrase (e.g., "Haan, le li.", "சாப்பிட்டேன்", "Mujhe chakkar aa raha hai")'
                className="flex-1 rounded-xl border border-clinical-border px-4 py-3 text-base text-clinical-ink focus:border-clinical-blue focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-clinical-border bg-slate-900 px-5 py-3 text-base font-semibold text-white hover:bg-slate-800"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                Send Response
              </button>
            </form>

            {/* Evaluator Simulation Controls */}
            <div className="mt-5 w-full rounded-xl border border-dashed border-clinical-border bg-slate-50 p-4 text-left">
              <p className="text-xs font-bold uppercase tracking-wide text-clinical-muted">
                Evaluator Quick Simulation Controls (Test All 4 Flows)
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => processTranscript('Haan, le li.')}
                  className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-clinical-green hover:bg-emerald-50"
                >
                  Simulate: Successful Response
                </button>
                <button
                  type="button"
                  onClick={() => processTranscript('Baad mein loongi')}
                  className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-clinical-amber hover:bg-amber-50"
                >
                  Simulate: Delayed Response
                </button>
                <button
                  type="button"
                  onClick={() => processTranscript('Haan le li par mujhe chakkar aa raha hai')}
                  className="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-clinical-red hover:bg-red-50"
                >
                  Simulate: Health Concern
                </button>
                <button
                  type="button"
                  onClick={handleSimulateNoResponse}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-clinical-ink hover:bg-slate-100"
                >
                  <PhoneMissed className="h-3.5 w-3.5" aria-hidden="true" />
                  Simulate: No Response ({activeReminder?.attemptCount ?? 0}/2 attempts)
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Outcome / Receipt / Classification Readout */}
      {lastResult && (
        <section
          aria-live="polite"
          className={`rounded-2xl border-2 p-5 shadow-sm ${
            lastResult.classification.intent === 'TAKEN'
              ? 'border-emerald-300 bg-clinical-greenSoft'
              : lastResult.classification.intent === 'DELAYED'
                ? 'border-amber-300 bg-clinical-amberSoft'
                : lastResult.classification.intent === 'HEALTH_CONCERN' ||
                    lastResult.escalationTriggered
                  ? 'border-red-300 bg-clinical-redSoft'
                  : 'border-slate-300 bg-white'
          }`}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-white px-3 py-0.5 text-xs font-bold text-clinical-ink shadow-sm">
                  Classified Intent: {lastResult.classification.intent}
                </span>
                <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-xs font-medium text-clinical-muted">
                  Language: {lastResult.classification.detectedLanguage}
                </span>
                {lastResult.classification.overrideApplied && (
                  <span className="rounded-full bg-clinical-red px-2.5 py-0.5 text-xs font-bold text-white">
                    {lastResult.classification.overrideApplied}
                  </span>
                )}
              </div>

              <p className="text-sm font-medium text-clinical-muted">
                Recognized Utterance: <strong className="text-clinical-ink">&ldquo;{lastResult.transcript}&rdquo;</strong>
              </p>

              <p className="text-xl font-bold text-clinical-ink">
                Assistant: &ldquo;{lastResult.assistantReply}&rdquo;
              </p>
            </div>

            <Link
              href="/alerts"
              className="shrink-0 rounded-lg border border-clinical-border bg-white px-3.5 py-2 text-xs font-bold text-clinical-ink hover:bg-slate-50"
            >
              View Ledger &amp; Alerts →
            </Link>
          </div>

          {/* Green Confirmation Receipt for TAKEN */}
          {lastResult.classification.intent === 'TAKEN' && (
            <div className="mt-4 flex flex-col gap-2 rounded-xl border border-emerald-300 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-clinical-green" aria-hidden="true" />
                <div>
                  <p className="text-base font-bold text-clinical-green">
                    Adherence Confirmation Receipt
                    {lastResult.isDuplicateConfirmation ? ' (Duplicate Confirmation Safely Ignored)' : ''}
                  </p>
                  <p className="text-sm text-clinical-ink">
                    Medicine: <strong>{lastResult.medicineRef}</strong>
                  </p>
                  <p className="text-xs text-clinical-muted">
                    Timestamp: {formatIsoTimestamp(lastResult.recordedAt ?? new Date().toISOString())}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-clinical-green">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Saved to Local Ledger
              </span>
            </div>
          )}

          {/* Urgent Caregiver Alert Card inside Senior View when Health Concern or 2-Attempt Escalation */}
          {(lastResult.classification.intent === 'HEALTH_CONCERN' || lastResult.escalationTriggered) && (
            <div className="mt-4 flex flex-col gap-3 rounded-xl border border-red-300 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-clinical-red" aria-hidden="true" />
                <div>
                  <p className="text-base font-bold text-clinical-red">
                    High-Priority Caregiver Alert Dispatched ({activePatient.caregiverName})
                  </p>
                  <p className="text-xs text-clinical-muted">
                    Please sit safely and wait for {activePatient.caregiverName} to check on you. For urgent symptoms, seek immediate medical attention (108 / 112).
                  </p>
                </div>
              </div>
              <a
                href={`tel:${activePatient.caregiverPhone.replace(/\s+/g, '')}`}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-clinical-red px-4 py-3 text-sm font-bold text-white hover:bg-red-800"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                Call {activePatient.caregiverName}
              </a>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default function SeniorVoicePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl rounded-2xl border border-clinical-border bg-white p-8 text-center text-sm text-clinical-muted">
          Loading Senior Voice Interface...
        </div>
      }
    >
      <SeniorVoiceContent />
    </Suspense>
  );
}
