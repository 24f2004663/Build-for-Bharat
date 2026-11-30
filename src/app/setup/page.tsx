'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  FileText,
  Key,
  Pill,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { useDawaiSunao } from '@/context/DawaiSunaoContext';
import { MealRelation, SupportedLanguage } from '@/types/domain';
import { formatTime12h } from '@/lib/dateUtils';
import { LANGUAGE_META, mealRelationLabel } from '@/lib/uiLabels';
import { ParsedPrescriptionDraft } from '@/lib/prescriptionParser';

const SAMPLE_PRESCRIPTION_NOTE =
  'Glimepiride 1mg - 1 tablet before food at 08:30 AM daily for blood sugar';

export default function MedicationSetupPage() {
  const {
    state,
    activePatient,
    createPatient,
    addMedication,
    toggleMedicationVerification,
  } = useDawaiSunao();

  // Senior registration form state
  const [patientName, setPatientName] = useState('');
  const [greetingName, setGreetingName] = useState('');
  const [age, setAge] = useState('70');
  const [preferredLanguage, setPreferredLanguage] = useState<SupportedLanguage>('hi-IN');
  const [caregiverName, setCaregiverName] = useState('');
  const [caregiverPhone, setCaregiverPhone] = useState('');
  const [conditionsSummary, setConditionsSummary] = useState('');
  const [patientErrors, setPatientErrors] = useState<string[]>([]);
  const [patientSuccess, setPatientSuccess] = useState<string | null>(null);

  // Medication setup form state
  const [medName, setMedName] = useState('');
  const [friendlyLabel, setFriendlyLabel] = useState('');
  const [dosage, setDosage] = useState('1 tablet');
  const [scheduledTime, setScheduledTime] = useState('09:00');
  const [mealRelation, setMealRelation] = useState<MealRelation>('after_food');
  const [visualDescription, setVisualDescription] = useState('');
  const [verificationNote, setVerificationNote] = useState('');
  const [verifiedByCaregiver, setVerifiedByCaregiver] = useState(false);
  const [medErrors, setMedErrors] = useState<string[]>([]);
  const [medSuccess, setMedSuccess] = useState<string | null>(null);

  // Prescription Ingestion Mode (OCR vs Text)
  const [ingestionTab, setIngestionTab] = useState<'ocr' | 'text'>('ocr');

  // OCR state
  const [ocrImagePreview, setOcrImagePreview] = useState<string | null>(null);
  const [ocrFileName, setOcrFileName] = useState<string | null>(null);
  const [ocrBase64, setOcrBase64] = useState<string | null>(null);
  const [ocrMimeType, setOcrMimeType] = useState<string>('image/jpeg');
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrNotice, setOcrNotice] = useState<string | null>(null);
  const [rawOcrText, setRawOcrText] = useState<string | null>(null);
  const [showRawOcr, setShowRawOcr] = useState(false);
  const [ocrMedications, setOcrMedications] = useState<ParsedPrescriptionDraft[]>([]);

  // Optional prescription text draft extractor
  const [prescriptionText, setPrescriptionText] = useState('');
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftNotice, setDraftNotice] = useState<string | null>(null);

  // Gemini API Key config (persisted in localStorage)
  const [apiKey, setApiKey] = useState('');
  const [inputKey, setInputKey] = useState('');
  const [showKeyConfig, setShowKeyConfig] = useState(false);
  const [keySavedMsg, setKeySavedMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('gemini_api_key') || '';
      if (stored) {
        setApiKey(stored);
        setInputKey(stored);
      }
    } catch {}
  }, []);

  function handleSaveApiKey(e: React.FormEvent) {
    e.preventDefault();
    const clean = inputKey.trim();
    setApiKey(clean);
    try {
      if (clean) {
        localStorage.setItem('gemini_api_key', clean);
        setKeySavedMsg('Gemini API key saved.');
      } else {
        localStorage.removeItem('gemini_api_key');
        setKeySavedMsg('Gemini API key removed.');
      }
      setTimeout(() => setKeySavedMsg(null), 3000);
    } catch {}
    setShowKeyConfig(false);
  }

  const patientMedications = useMemo(() => {
    const schedByMed = new Map(state.schedules.map((s) => [s.medicationId, s]));
    return state.medications
      .filter((m) => m.patientId === activePatient.id)
      .map((med) => ({
        med,
        schedule: schedByMed.get(med.id),
      }));
  }, [state.medications, state.schedules, activePatient.id]);

  function handleRegisterPatient(e: React.FormEvent) {
    e.preventDefault();
    setPatientErrors([]);
    setPatientSuccess(null);

    const result = createPatient({
      name: patientName,
      preferredGreetingName: greetingName,
      age: Number(age),
      preferredLanguage,
      caregiverName,
      caregiverPhone,
      conditionsSummary,
    });

    if (!result.ok) {
      setPatientErrors(result.errors ?? ['Unable to register senior profile.']);
      return;
    }

    setPatientSuccess(
      `Registered ${result.patient!.name} ("${result.patient!.preferredGreetingName}") and set as active senior.`
    );
    setPatientName('');
    setGreetingName('');
    setCaregiverName('');
    setCaregiverPhone('');
    setConditionsSummary('');
  }

  function handleAddMedication(e: React.FormEvent) {
    e.preventDefault();
    setMedErrors([]);
    setMedSuccess(null);

    const result = addMedication({
      patientId: activePatient.id,
      name: medName,
      friendlyLabel,
      dosage,
      scheduledTime,
      mealRelation,
      visualDescription,
      verifiedByCaregiver,
      verificationNote,
    });

    if (!result.ok) {
      setMedErrors(result.errors ?? ['Unable to save medication.']);
      return;
    }

    setMedSuccess(
      verifiedByCaregiver
        ? `Saved and verified "${medName}". Voice reminders are now active at ${formatTime12h(
            scheduledTime
          )}.`
        : `Saved "${medName}" as an UNVERIFIED draft. Reminders remain blocked until you mark it verified below.`
    );
    setMedName('');
    setFriendlyLabel('');
    setDosage('1 tablet');
    setVisualDescription('');
    setVerificationNote('');
    setVerifiedByCaregiver(false);
  }

  function populateFormFromDraft(draft: ParsedPrescriptionDraft) {
    setMedName(draft.name);
    setFriendlyLabel(draft.friendlyLabel);
    setDosage(draft.dosage);
    setScheduledTime(draft.scheduledTime);
    setMealRelation(draft.mealRelation);
    setVisualDescription(draft.visualDescription);
    setVerificationNote(draft.rawOcrText ? 'Scanned from prescription photo OCR' : '');
    // Safety invariant: extraction NEVER auto-verifies!
    setVerifiedByCaregiver(false);
  }

  function handleQuickAddExtracted(draft: ParsedPrescriptionDraft) {
    const result = addMedication({
      patientId: activePatient.id,
      name: draft.name,
      friendlyLabel: draft.friendlyLabel,
      dosage: draft.dosage,
      scheduledTime: draft.scheduledTime,
      mealRelation: draft.mealRelation,
      visualDescription: draft.visualDescription,
      verifiedByCaregiver: false, // Must remain unverified until caregiver checks!
      verificationNote: 'Imported from Prescription Vision OCR',
    });

    if (result.ok) {
      setMedSuccess(`Added "${draft.name}" as an unverified draft. Verify below to activate voice reminders.`);
      // Remove from OCR list once added
      setOcrMedications((prev) => prev.filter((m) => m.name !== draft.name));
    }
  }

  function handleImageFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrFileName(file.name);
    setOcrMimeType(file.type || 'image/jpeg');
    setOcrNotice(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      setOcrImagePreview(dataUrl);
      setOcrBase64(dataUrl);
    };
    reader.readAsDataURL(file);
  }

  function handleClearOcrImage() {
    setOcrImagePreview(null);
    setOcrFileName(null);
    setOcrBase64(null);
    setOcrMedications([]);
    setRawOcrText(null);
    setOcrNotice(null);
  }

  async function handleRunPrescriptionOcr(presetTag?: string) {
    setOcrLoading(true);
    setOcrNotice(null);
    try {
      const payload: { imageBase64?: string; mimeType?: string; samplePreset?: string; apiKey?: string } = {};
      if (presetTag) {
        payload.samplePreset = presetTag;
      } else if (ocrBase64) {
        payload.imageBase64 = ocrBase64;
        payload.mimeType = ocrMimeType;
      } else {
        setOcrNotice('Please upload a prescription photo or click a sample prescription below.');
        setOcrLoading(false);
        return;
      }

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (apiKey.trim()) {
        headers['x-gemini-api-key'] = apiKey.trim();
        payload.apiKey = apiKey.trim();
      }

      const response = await fetch('/api/prescription-ocr', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        setOcrNotice('Prescription OCR scan failed. Please check image or enter details manually.');
        return;
      }

      const data = await response.json();
      if (data.medications && data.medications.length > 0) {
        setOcrMedications(data.medications);
        setRawOcrText(data.rawOcrText || null);
        setOcrNotice(data.warning || `Successfully extracted ${data.medications.length} prescription medications.`);
        
        // Auto-select the first medicine into the form
        const first = data.medications[0];
        populateFormFromDraft(first);
      } else {
        setOcrNotice('No clear medicines identified in image. Try another photo or enter manually.');
      }
    } catch {
      setOcrNotice('Network error during OCR processing. Please fill form manually.');
    } finally {
      setOcrLoading(false);
    }
  }

  async function handleExtractDraft() {
    if (!prescriptionText.trim()) {
      setDraftNotice('Paste a short prescription snippet first, or click "Load Sample Note".');
      return;
    }
    setDraftLoading(true);
    setDraftNotice(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (apiKey.trim()) {
        headers['x-gemini-api-key'] = apiKey.trim();
      }

      const response = await fetch('/api/prescription-draft', {
        method: 'POST',
        headers,
        body: JSON.stringify({ prescriptionText, apiKey: apiKey.trim() }),
      });
      if (!response.ok) {
        setDraftNotice('Could not extract draft fields; please enter fields manually.');
        return;
      }
      const draft = (await response.json()) as ParsedPrescriptionDraft;
      populateFormFromDraft(draft);
      setDraftNotice(draft.warning);
    } catch {
      setDraftNotice('Network unavailable; please fill the medication form manually.');
    } finally {
      setDraftLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-xl border border-clinical-border bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-clinical-ink">
              Medication Setup &amp; Caregiver Verification
            </h1>
            <p className="mt-1 text-sm text-clinical-muted">
              Configuring schedule for active senior:{' '}
              <strong className="text-clinical-ink">
                {activePatient.name} ({activePatient.preferredGreetingName})
              </strong>{' '}
              · {LANGUAGE_META[activePatient.preferredLanguage].label}
            </p>
          </div>
          <Link
            href="/senior"
            className="inline-flex items-center justify-center rounded-lg bg-clinical-blue px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Test in Senior Voice Mode →
          </Link>
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-blue-200 bg-clinical-blueSoft/70 p-3 text-xs text-blue-950">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-clinical-blue" aria-hidden="true" />
          <span>
            <strong>Clinical Safety Gate:</strong> DawaiSunao never prescribes medicines or modifies
            dosages. Only entries explicitly marked <em>Verified by Caregiver</em> can activate
            voice reminders.
          </span>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Form 1: Add & Verify Medication */}
        <section className="rounded-xl border border-clinical-border bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <Pill className="h-5 w-5 text-clinical-blue" aria-hidden="true" />
            <h2 className="text-lg font-bold text-clinical-ink">
              Add Medication for {activePatient.preferredGreetingName}
            </h2>
          </div>

          {/* PRESCRIPTION INGESTION SUITE: OCR + TEXT ASSISTANT */}
          <div className="mb-5 rounded-xl border border-clinical-border bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5 mb-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-clinical-ink">
                  <Sparkles className="h-4 w-4 text-clinical-lavender" aria-hidden="true" />
                  Prescription Ingestion Suite
                </span>
                <button
                  type="button"
                  onClick={() => setShowKeyConfig((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors ${
                    apiKey
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                      : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                  }`}
                  title="Configure Google Gemini Vision AI API Key"
                >
                  <Key className="h-3 w-3" aria-hidden="true" />
                  {apiKey ? 'Gemini Vision Active' : 'Connect Gemini API Key'}
                </button>
              </div>
              <div className="flex gap-1 rounded-lg bg-slate-200/70 p-0.5">
                <button
                  type="button"
                  onClick={() => setIngestionTab('ocr')}
                  className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    ingestionTab === 'ocr'
                      ? 'bg-white text-clinical-blue shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  Photo OCR
                </button>
                <button
                  type="button"
                  onClick={() => setIngestionTab('text')}
                  className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    ingestionTab === 'text'
                      ? 'bg-white text-clinical-blue shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  Text Draft
                </button>
              </div>
            </div>

            {/* GEMINI API KEY DRAWER */}
            {showKeyConfig && (
              <form onSubmit={handleSaveApiKey} className="mb-3 rounded-lg border border-slate-200 bg-white p-3 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-clinical-ink">Google Gemini API Key Setup</span>
                  <button
                    type="button"
                    onClick={() => setShowKeyConfig(false)}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="text-[11px] text-slate-500">
                  Connect your Google AI Studio API key to enable live Gemini 2.5 Flash Multimodal Vision for handwritten prescription scanning. Saved locally in your browser.
                </p>
                <div className="flex gap-2">
                  <input
                    type="password"
                    placeholder="AIzaSy..."
                    value={inputKey}
                    onChange={(e) => setInputKey(e.target.value)}
                    className="flex-1 rounded-md border border-slate-300 px-2.5 py-1 text-xs focus:border-clinical-blue focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-md bg-clinical-blue px-3 py-1 font-semibold text-white hover:bg-blue-600"
                  >
                    Save
                  </button>
                  {apiKey && (
                    <button
                      type="button"
                      onClick={() => {
                        setInputKey('');
                        setApiKey('');
                        try {
                          localStorage.removeItem('gemini_api_key');
                        } catch {}
                        setShowKeyConfig(false);
                      }}
                      className="rounded-md border border-slate-200 px-2 py-1 text-slate-600 hover:bg-slate-100"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </form>
            )}
            {keySavedMsg && (
              <div className="mb-2 text-xs text-emerald-600 font-medium">✓ {keySavedMsg}</div>
            )}

            {/* TAB 1: PRESCRIPTION PHOTO OCR */}
            {ingestionTab === 'ocr' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600">Scan printed or handwritten doctor prescription:</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleRunPrescriptionOcr('diabetic')}
                      className="font-semibold text-clinical-blue hover:underline"
                    >
                      Sample 1: Diabetic Rx (3)
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => handleRunPrescriptionOcr('cardio')}
                      className="font-semibold text-clinical-blue hover:underline"
                    >
                      Sample 2: Cardio Rx (2)
                    </button>
                  </div>
                </div>

                {/* Upload or Dropzone area */}
                {!ocrImagePreview ? (
                  <label className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-white p-4 hover:border-clinical-blue cursor-pointer transition-colors">
                    <Upload className="h-6 w-6 text-slate-400 mb-1" aria-hidden="true" />
                    <span className="text-xs font-semibold text-clinical-ink">Click or Drag &amp; Drop Prescription Photo</span>
                    <span className="text-[11px] text-slate-500 mt-0.5">Supports PNG, JPG, WebP up to 10MB</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleImageFileChange}
                      className="hidden"
                    />
                  </label>
                ) : (
                  <div className="rounded-lg border border-slate-200 bg-white p-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={ocrImagePreview}
                        alt="Prescription preview"
                        className="h-12 w-12 rounded object-cover border border-slate-200 shrink-0"
                      />
                      <div className="truncate">
                        <p className="text-xs font-semibold text-clinical-ink truncate">{ocrFileName || 'prescription-sheet.jpg'}</p>
                        <p className="text-[11px] text-slate-500">Ready for Vision OCR scan</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={ocrLoading}
                        onClick={() => handleRunPrescriptionOcr()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-clinical-blue px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                      >
                        {ocrLoading ? (
                          <>
                            <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" />
                            Scanning...
                          </>
                        ) : (
                          <>
                            <Sparkles className="h-3 w-3" aria-hidden="true" />
                            Run Vision OCR
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={handleClearOcrImage}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-red-500 hover:bg-red-50"
                        title="Remove image"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Extracted Medications List */}
                {ocrMedications.length > 0 && (
                  <div className="mt-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-clinical-ink">
                        Found {ocrMedications.length} Prescribed Medications:
                      </span>
                      <span className="text-[11px] text-clinical-amber font-semibold">
                        Select to populate form · Unverified
                      </span>
                    </div>

                    <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                      {ocrMedications.map((med, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-2.5 hover:border-clinical-blue transition-colors text-xs"
                        >
                          <div>
                            <span className="font-bold text-clinical-ink">{med.name}</span>
                            <span className="text-slate-500 ml-1.5">({med.friendlyLabel})</span>
                            <div className="text-[11px] text-slate-600 mt-0.5">
                              {med.dosage} · {formatTime12h(med.scheduledTime)} · {mealRelationLabel(med.mealRelation)}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => populateFormFromDraft(med)}
                              className="rounded border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              Edit in Form
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuickAddExtracted(med)}
                              className="rounded bg-clinical-blue px-2 py-1 text-[11px] font-semibold text-white hover:bg-blue-800"
                            >
                              + Quick Add
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Raw OCR Text Accordion */}
                    {rawOcrText && (
                      <div className="mt-2 pt-2 border-t border-slate-200">
                        <button
                          type="button"
                          onClick={() => setShowRawOcr(!showRawOcr)}
                          className="flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900"
                        >
                          {showRawOcr ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                          {showRawOcr ? 'Hide Raw OCR Text' : 'View Raw OCR Transcript'}
                        </button>
                        {showRawOcr && (
                          <pre className="mt-1.5 p-2 rounded bg-white border border-slate-200 text-[10px] text-slate-700 font-mono overflow-x-auto whitespace-pre-wrap">
                            {rawOcrText}
                          </pre>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {ocrNotice && (
                  <p className="text-xs text-clinical-amber font-medium">{ocrNotice}</p>
                )}
              </div>
            )}

            {/* TAB 2: TEXT / SPOKEN NOTE HELPER */}
            {ingestionTab === 'text' && (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-600">Paste doctor note or prescription line:</span>
                  <button
                    type="button"
                    onClick={() => setPrescriptionText(SAMPLE_PRESCRIPTION_NOTE)}
                    className="text-xs font-semibold text-clinical-blue hover:underline"
                  >
                    Load Sample Note
                  </button>
                </div>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    aria-label="Optional prescription note text"
                    value={prescriptionText}
                    onChange={(e) => setPrescriptionText(e.target.value)}
                    placeholder="Paste prescription line, e.g. Metformin 500mg 1 tab after food 08:00 AM"
                    className="flex-1 rounded-lg border border-clinical-border bg-white px-3 py-2 text-xs text-clinical-ink focus:border-clinical-blue focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={draftLoading}
                    onClick={handleExtractDraft}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-clinical-border bg-white px-3 py-2 text-xs font-semibold text-clinical-ink hover:bg-slate-100 disabled:opacity-50"
                  >
                    <FileText className="h-3.5 w-3.5 text-clinical-lavender" aria-hidden="true" />
                    {draftLoading ? 'Drafting...' : 'Draft Fields'}
                  </button>
                </div>
                {draftNotice && (
                  <p className="mt-2 text-xs text-clinical-amber">{draftNotice}</p>
                )}
              </div>
            )}
          </div>

          <form onSubmit={handleAddMedication} className="space-y-4">
            {medErrors.length > 0 && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-clinical-redSoft p-3 text-xs text-clinical-red"
              >
                <ul className="list-disc pl-4 space-y-0.5">
                  {medErrors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            {medSuccess && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-clinical-greenSoft p-3 text-xs font-medium text-clinical-green"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{medSuccess}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="med-name" className="block text-xs font-semibold text-clinical-ink">
                  Medication Name *
                </label>
                <input
                  id="med-name"
                  type="text"
                  required
                  value={medName}
                  onChange={(e) => setMedName(e.target.value)}
                  placeholder="e.g., Metformin 500mg"
                  className="mt-1 w-full rounded-lg border border-clinical-border px-3 py-2 text-sm focus:border-clinical-blue focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="med-friendly-label"
                  className="block text-xs font-semibold text-clinical-ink"
                >
                  Spoken Label for Senior
                </label>
                <input
                  id="med-friendly-label"
                  type="text"
                  value={friendlyLabel}
                  onChange={(e) => setFriendlyLabel(e.target.value)}
                  placeholder="e.g., Sugar medicine"
                  className="mt-1 w-full rounded-lg border border-clinical-border px-3 py-2 text-sm focus:border-clinical-blue focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="med-dosage" className="block text-xs font-semibold text-clinical-ink">
                  Prescribed Dosage *
                </label>
                <input
                  id="med-dosage"
                  type="text"
                  required
                  value={dosage}
                  onChange={(e) => setDosage(e.target.value)}
                  placeholder="e.g., 1 tablet"
                  className="mt-1 w-full rounded-lg border border-clinical-border px-3 py-2 text-sm focus:border-clinical-blue focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="med-time" className="block text-xs font-semibold text-clinical-ink">
                  Reminder Time *
                </label>
                <input
                  id="med-time"
                  type="time"
                  required
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-clinical-border px-3 py-2 text-sm focus:border-clinical-blue focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="med-meal" className="block text-xs font-semibold text-clinical-ink">
                  Meal Relation *
                </label>
                <select
                  id="med-meal"
                  value={mealRelation}
                  onChange={(e) => setMealRelation(e.target.value as MealRelation)}
                  className="mt-1 w-full rounded-lg border border-clinical-border bg-white px-3 py-2 text-sm focus:border-clinical-blue focus:outline-none"
                >
                  <option value="before_food">Before food</option>
                  <option value="after_food">After food</option>
                  <option value="no_meal_relation">No meal relation</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="med-visual-desc"
                className="block text-xs font-semibold text-clinical-ink"
              >
                Caregiver-Confirmed Visual Description *
              </label>
              <input
                id="med-visual-desc"
                type="text"
                required
                value={visualDescription}
                onChange={(e) => setVisualDescription(e.target.value)}
                placeholder="e.g., Small round white tablet in blue blister strip"
                className="mt-1 w-full rounded-lg border border-clinical-border px-3 py-2 text-sm focus:border-clinical-blue focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="med-verification-note"
                className="block text-xs font-semibold text-clinical-ink"
              >
                Prescription Reference Note (Optional)
              </label>
              <input
                id="med-verification-note"
                type="text"
                value={verificationNote}
                onChange={(e) => setVerificationNote(e.target.value)}
                placeholder="e.g., Verified against Dr. Mehta prescription"
                className="mt-1 w-full rounded-lg border border-clinical-border px-3 py-2 text-sm focus:border-clinical-blue focus:outline-none"
              />
            </div>

            <label className="flex items-start gap-3 rounded-lg border border-clinical-border bg-slate-50 p-3 cursor-pointer">
              <input
                id="med-verified-checkbox"
                type="checkbox"
                checked={verifiedByCaregiver}
                onChange={(e) => setVerifiedByCaregiver(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-clinical-blue focus:ring-clinical-blue"
              />
              <span className="text-xs text-clinical-ink">
                <strong>Caregiver Verification:</strong> I have checked the physical medicine strip and
                doctor&apos;s prescription, and authorize activating voice reminders for this entry.
              </span>
            </label>

            <button
              type="submit"
              className="w-full rounded-lg bg-clinical-blue px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-clinical-blue"
            >
              Save Medication Entry
            </button>
          </form>
        </section>

        {/* Form 2: Register Senior Profile */}
        <section className="rounded-xl border border-clinical-border bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-clinical-lavender" aria-hidden="true" />
            <h2 className="text-lg font-bold text-clinical-ink">Register a New Senior</h2>
          </div>

          <form onSubmit={handleRegisterPatient} className="space-y-4">
            {patientErrors.length > 0 && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-clinical-redSoft p-3 text-xs text-clinical-red"
              >
                <ul className="list-disc pl-4 space-y-0.5">
                  {patientErrors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            {patientSuccess && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-clinical-greenSoft p-3 text-xs font-medium text-clinical-green"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{patientSuccess}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="patient-name"
                  className="block text-xs font-semibold text-clinical-ink"
                >
                  Senior Full Name *
                </label>
                <input
                  id="patient-name"
                  type="text"
                  required
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="e.g., Ramesh Iyer"
                  className="mt-1 w-full rounded-lg border border-clinical-border px-3 py-2 text-sm focus:border-clinical-blue focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="patient-greeting"
                  className="block text-xs font-semibold text-clinical-ink"
                >
                  Preferred Spoken Greeting *
                </label>
                <input
                  id="patient-greeting"
                  type="text"
                  required
                  value={greetingName}
                  onChange={(e) => setGreetingName(e.target.value)}
                  placeholder="e.g., Appa, Dadi, Amma"
                  className="mt-1 w-full rounded-lg border border-clinical-border px-3 py-2 text-sm focus:border-clinical-blue focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="patient-age"
                  className="block text-xs font-semibold text-clinical-ink"
                >
                  Age *
                </label>
                <input
                  id="patient-age"
                  type="number"
                  min={1}
                  max={120}
                  required
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-clinical-border px-3 py-2 text-sm focus:border-clinical-blue focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="patient-lang"
                  className="block text-xs font-semibold text-clinical-ink"
                >
                  Preferred Language *
                </label>
                <select
                  id="patient-lang"
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value as SupportedLanguage)}
                  className="mt-1 w-full rounded-lg border border-clinical-border bg-white px-3 py-2 text-sm focus:border-clinical-blue focus:outline-none"
                >
                  <option value="hi-IN">Hindi (hi-IN)</option>
                  <option value="ta-IN">Tamil (ta-IN)</option>
                  <option value="en-IN">Indian English (en-IN)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="caregiver-name"
                  className="block text-xs font-semibold text-clinical-ink"
                >
                  Caregiver Name *
                </label>
                <input
                  id="caregiver-name"
                  type="text"
                  required
                  value={caregiverName}
                  onChange={(e) => setCaregiverName(e.target.value)}
                  placeholder="e.g., Karthik Iyer"
                  className="mt-1 w-full rounded-lg border border-clinical-border px-3 py-2 text-sm focus:border-clinical-blue focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="caregiver-phone"
                  className="block text-xs font-semibold text-clinical-ink"
                >
                  Caregiver Contact Phone *
                </label>
                <input
                  id="caregiver-phone"
                  type="tel"
                  required
                  value={caregiverPhone}
                  onChange={(e) => setCaregiverPhone(e.target.value)}
                  placeholder="e.g., +91 98400 11223"
                  className="mt-1 w-full rounded-lg border border-clinical-border px-3 py-2 text-sm focus:border-clinical-blue focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="patient-conditions"
                className="block text-xs font-semibold text-clinical-ink"
              >
                Caregiver Health Context Note (Optional)
              </label>
              <input
                id="patient-conditions"
                type="text"
                value={conditionsSummary}
                onChange={(e) => setConditionsSummary(e.target.value)}
                placeholder="e.g., Morning vision difficulty; prefers slow speech"
                className="mt-1 w-full rounded-lg border border-clinical-border px-3 py-2 text-sm focus:border-clinical-blue focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-lg border border-clinical-lavender bg-clinical-lavenderSoft px-4 py-2.5 text-sm font-semibold text-clinical-lavender hover:bg-violet-100 focus:outline-none focus:ring-2 focus:ring-clinical-lavender"
            >
              Register Senior Profile
            </button>
          </form>
        </section>
      </div>

      {/* Verification Registry Table */}
      <section className="rounded-xl border border-clinical-border bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <ClipboardCheck className="h-5 w-5 text-clinical-green" aria-hidden="true" />
          <div>
            <h2 className="text-lg font-bold text-clinical-ink">
              Medication Verification Registry ({activePatient.preferredGreetingName})
            </h2>
            <p className="text-xs text-clinical-muted">
              Toggle caregiver verification to activate or pause reminders for any medicine.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {patientMedications.map(({ med, schedule }) => (
            <div
              key={med.id}
              className="flex flex-col gap-3 rounded-xl border border-clinical-border p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-clinical-ink">{med.name}</span>
                  <span className="text-xs text-clinical-muted">({med.friendlyLabel})</span>
                  {med.verifiedByCaregiver ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-clinical-greenSoft px-2.5 py-0.5 text-xs font-semibold text-clinical-green">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Verified · Reminder Active
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-clinical-amber">
                      <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Unverified · Reminders Blocked
                    </span>
                  )}
                </div>
                <p className="text-sm text-clinical-muted">
                  {med.dosage} · {schedule ? formatTime12h(schedule.scheduledTime) : 'No time'} ·{' '}
                  {mealRelationLabel(med.mealRelation)} · Visual: {med.visualDescription}
                </p>
              </div>

              <button
                type="button"
                onClick={() => toggleMedicationVerification(med.id, !med.verifiedByCaregiver)}
                className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  med.verifiedByCaregiver
                    ? 'border border-clinical-border bg-slate-50 text-clinical-ink hover:bg-slate-100'
                    : 'bg-clinical-green text-white hover:bg-emerald-800'
                }`}
              >
                {med.verifiedByCaregiver ? 'Pause / Mark Unverified' : 'Verify & Activate Reminder'}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
