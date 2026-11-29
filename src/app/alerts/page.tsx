'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  ClipboardList,
  MessageSquareText,
  Phone,
  ShieldAlert,
} from 'lucide-react';
import { useDawaiSunao } from '@/context/DawaiSunaoContext';
import { formatIsoTimestamp } from '@/lib/dateUtils';

export default function AlertsAndLedgerPage() {
  const { state, activePatient, acknowledgeAlert } = useDawaiSunao();

  const medMap = useMemo(
    () => new Map(state.medications.map((m) => [m.id, m])),
    [state.medications]
  );

  const patientAlerts = useMemo(
    () => state.alerts.filter((a) => a.patientId === activePatient.id),
    [state.alerts, activePatient.id]
  );

  const patientEvents = useMemo(
    () => state.adherenceEvents.filter((e) => e.patientId === activePatient.id),
    [state.adherenceEvents, activePatient.id]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-xl border border-clinical-border bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-clinical-ink">
              Adherence Ledger &amp; Caregiver Alerts
            </h1>
            <p className="mt-1 text-sm text-clinical-muted">
              Complete audit log and simulated caregiver alerts for{' '}
              <strong className="text-clinical-ink">
                {activePatient.name} ({activePatient.preferredGreetingName})
              </strong>
              .
            </p>
          </div>
          <Link
            href="/senior"
            className="inline-flex items-center justify-center rounded-lg bg-clinical-blue px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Simulate Another Response →
          </Link>
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-clinical-amberSoft/70 p-3 text-xs text-amber-950">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-clinical-amber" aria-hidden="true" />
          <span>
            <strong>Simulation Notice:</strong> All WhatsApp notifications shown below are simulated
            locally for hackathon demonstration. No external WhatsApp or SMS API messages are sent.
          </span>
        </div>
      </section>

      {/* Caregiver Alerts & Simulated WhatsApp Feed */}
      <section className="rounded-xl border border-clinical-border bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <BellRing className="h-5 w-5 text-clinical-red" aria-hidden="true" />
          <h2 className="text-lg font-bold text-clinical-ink">
            Caregiver Alerts &amp; Simulated WhatsApp Notifications
          </h2>
        </div>

        {patientAlerts.length === 0 ? (
          <p className="text-sm text-clinical-muted">No caregiver alerts recorded yet.</p>
        ) : (
          <div className="space-y-3">
            {patientAlerts.map((alert) => {
              const isCritical = alert.priority === 'critical';
              const isHigh = alert.priority === 'high';
              return (
                <article
                  key={alert.id}
                  className={`rounded-xl border p-4 ${
                    isCritical
                      ? 'border-red-300 bg-clinical-redSoft/60'
                      : isHigh
                        ? 'border-amber-300 bg-clinical-amberSoft/60'
                        : 'border-clinical-border bg-slate-50/70'
                  }`}
                >
                  <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                            isCritical
                              ? 'bg-clinical-red text-white'
                              : isHigh
                                ? 'bg-clinical-amber text-white'
                                : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {isCritical || isHigh ? (
                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          )}
                          {alert.priority}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 border border-slate-200">
                          <MessageSquareText className="h-3 w-3 text-clinical-green" aria-hidden="true" />
                          SIMULATED WHATSAPP
                        </span>
                        <span className="text-xs text-clinical-muted">
                          {formatIsoTimestamp(alert.createdAt)}
                        </span>
                      </div>

                      <h3 className="text-base font-bold text-clinical-ink">{alert.title}</h3>
                      <p className="text-sm text-slate-800">{alert.message}</p>

                      {alert.reportedSymptom && (
                        <p className="text-xs font-semibold text-clinical-red">
                          Reported Concern: &ldquo;{alert.reportedSymptom}&rdquo;
                        </p>
                      )}

                      {alert.medicalGuidance && (
                        <p className="rounded-lg border border-red-200 bg-white px-3 py-2 text-xs text-red-950">
                          <strong>Non-Diagnostic Care Guidance:</strong> {alert.medicalGuidance}
                        </p>
                      )}

                      <p className="rounded-lg border border-clinical-border bg-white px-3 py-2 font-mono text-xs text-slate-700">
                        {alert.simulatedWhatsAppMessage}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {alert.caregiverPhone && (isCritical || isHigh) && (
                        <a
                          href={`tel:${alert.caregiverPhone.replace(/\s+/g, '')}`}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-clinical-red px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800"
                        >
                          <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                          One-Tap Call ({activePatient.caregiverPhone})
                        </a>
                      )}
                      {alert.acknowledged ? (
                        <span className="rounded-lg border border-emerald-200 bg-clinical-greenSoft px-3 py-2 text-xs font-semibold text-clinical-green">
                          Acknowledged
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => acknowledgeAlert(alert.id)}
                          className="rounded-lg border border-clinical-border bg-white px-3 py-2 text-xs font-semibold text-clinical-ink hover:bg-slate-100"
                        >
                          Acknowledge
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Adherence Ledger */}
      <section className="rounded-xl border border-clinical-border bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <ClipboardList className="h-5 w-5 text-clinical-blue" aria-hidden="true" />
          <h2 className="text-lg font-bold text-clinical-ink">Adherence Event Ledger</h2>
        </div>

        {patientEvents.length === 0 ? (
          <p className="text-sm text-clinical-muted">No adherence events recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-clinical-border text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-clinical-muted">
                <tr>
                  <th className="px-3 py-2.5">Timestamp</th>
                  <th className="px-3 py-2.5">Medication</th>
                  <th className="px-3 py-2.5">Status / Intent</th>
                  <th className="px-3 py-2.5">Utterance &amp; Language</th>
                  <th className="px-3 py-2.5">Audit Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-clinical-border bg-white">
                {patientEvents.map((evt) => {
                  const med = medMap.get(evt.medicationId);
                  return (
                    <tr key={evt.id} className="align-top">
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-clinical-muted">
                        {formatIsoTimestamp(evt.recordedAt)}
                      </td>
                      <td className="px-3 py-3 font-semibold text-clinical-ink">
                        {med ? `${med.name} (${med.dosage})` : evt.medicationId}
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            evt.status === 'TAKEN'
                              ? 'bg-clinical-greenSoft text-clinical-green'
                              : evt.status === 'DELAYED'
                                ? 'bg-clinical-amberSoft text-clinical-amber'
                                : 'bg-clinical-redSoft text-clinical-red'
                          }`}
                        >
                          {evt.status}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-xs text-clinical-ink">
                        <div>&ldquo;{evt.rawUtterance}&rdquo;</div>
                        <div className="mt-0.5 text-[11px] text-clinical-muted">
                          Detected: {evt.detectedLanguage}
                          {evt.matchedKeywords.length > 0
                            ? ` · Matched: ${evt.matchedKeywords.join(', ')}`
                            : ''}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs text-clinical-muted">{evt.note}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
