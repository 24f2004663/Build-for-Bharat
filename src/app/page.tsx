'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CalendarClock,
  CheckCircle2,
  Clock,
  Phone,
  PhoneCall,
  PlusCircle,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useDawaiSunao } from '@/context/DawaiSunaoContext';
import { formatIsoTimestamp, formatTime12h, getTodayDateKey } from '@/lib/dateUtils';
import { LANGUAGE_META, mealRelationLabel } from '@/lib/uiLabels';
import { StatusBadge } from '@/components/StatusBadge';

export default function CaregiverDashboardPage() {
  const { state, activePatient, metrics, acknowledgeAlert } = useDawaiSunao();
  const todayKey = getTodayDateKey();

  const patientMedications = useMemo(
    () => state.medications.filter((m) => m.patientId === activePatient.id),
    [state.medications, activePatient.id]
  );

  const scheduleRows = useMemo(() => {
    const medMap = new Map(patientMedications.map((m) => [m.id, m]));
    return state.schedules
      .filter((s) => s.patientId === activePatient.id)
      .map((schedule) => {
        const medication = medMap.get(schedule.medicationId);
        const reminder = state.reminders.find(
          (r) => r.scheduleId === schedule.id && r.scheduledForDate === todayKey
        );
        return { schedule, medication, reminder };
      })
      .filter((row) => Boolean(row.medication))
      .sort((a, b) => a.schedule.scheduledTime.localeCompare(b.schedule.scheduledTime));
  }, [patientMedications, state.schedules, state.reminders, activePatient.id, todayKey]);

  const upcomingRows = useMemo(
    () =>
      scheduleRows.filter(
        (r) =>
          r.medication!.verifiedByCaregiver &&
          r.schedule.active &&
          (!r.reminder ||
            r.reminder.status === 'scheduled' ||
            r.reminder.status === 'ringing' ||
            r.reminder.status === 'awaiting_response')
      ),
    [scheduleRows]
  );

  const patientAlerts = useMemo(
    () => state.alerts.filter((a) => a.patientId === activePatient.id),
    [state.alerts, activePatient.id]
  );

  const activeUrgentAlerts = useMemo(
    () =>
      patientAlerts.filter(
        (a) => !a.acknowledged && (a.priority === 'critical' || a.priority === 'high')
      ),
    [patientAlerts]
  );

  const recentNotifications = useMemo(() => patientAlerts.slice(0, 4), [patientAlerts]);

  return (
    <div className="space-y-6">
      {/* Urgent Health-Concern or Escalation Alerts Banner */}
      {activeUrgentAlerts.length > 0 && (
        <section aria-label="Urgent caregiver alerts" className="space-y-3">
          {activeUrgentAlerts.map((alert) => (
            <div
              key={alert.id}
              role="alert"
              className="rounded-xl border-2 border-red-300 bg-clinical-redSoft p-4 shadow-sm"
            >
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-clinical-red px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white">
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      {alert.priority === 'critical' ? 'Critical Health Concern' : 'Missed Dose Escalation'}
                    </span>
                    <span className="text-xs font-medium text-red-800">
                      {formatIsoTimestamp(alert.createdAt)}
                    </span>
                  </div>
                  <h2 className="text-lg font-bold text-red-950">{alert.title}</h2>
                  <p className="text-sm text-red-900">{alert.message}</p>
                  {alert.medicalGuidance && (
                    <p className="rounded-lg border border-red-200 bg-white/80 px-3 py-2 text-xs font-medium text-red-900">
                      Guidance: {alert.medicalGuidance}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {alert.caregiverPhone && (
                    <a
                      href={`tel:${alert.caregiverPhone.replace(/\s+/g, '')}`}
                      className="inline-flex items-center gap-2 rounded-lg bg-clinical-red px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-red-800 focus:outline-none focus:ring-2 focus:ring-red-600"
                    >
                      <Phone className="h-4 w-4" aria-hidden="true" />
                      Call {activePatient.caregiverName}
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => acknowledgeAlert(alert.id)}
                    className="rounded-lg border border-red-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-red-900 hover:bg-red-50"
                  >
                    Acknowledge
                  </button>
                </div>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Patient Profile Header + Quick Actions */}
      <section className="rounded-xl border border-clinical-border bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-clinical-blueSoft px-2.5 py-0.5 text-xs font-semibold text-clinical-blue">
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Senior Profile
              </span>
              <span className="inline-flex items-center rounded-full bg-clinical-lavenderSoft px-2.5 py-0.5 text-xs font-semibold text-clinical-lavender">
                Preferred Voice: {LANGUAGE_META[activePatient.preferredLanguage].label} (
                {LANGUAGE_META[activePatient.preferredLanguage].code})
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-clinical-ink">
              {activePatient.name}{' '}
              <span className="text-lg font-medium text-clinical-muted">
                (called &ldquo;{activePatient.preferredGreetingName}&rdquo;, Age {activePatient.age})
              </span>
            </h1>
            <p className="text-sm text-clinical-muted">
              Primary Caregiver: <strong className="text-clinical-ink">{activePatient.caregiverName}</strong> ·{' '}
              <a
                href={`tel:${activePatient.caregiverPhone.replace(/\s+/g, '')}`}
                className="font-medium text-clinical-blue hover:underline"
              >
                {activePatient.caregiverPhone}
              </a>
              {activePatient.conditionsSummary ? ` · ${activePatient.conditionsSummary}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/setup"
              className="inline-flex items-center gap-2 rounded-lg border border-clinical-border bg-white px-4 py-2.5 text-sm font-semibold text-clinical-ink hover:bg-slate-50"
            >
              <PlusCircle className="h-4 w-4 text-clinical-blue" aria-hidden="true" />
              Add / Verify Medicine
            </Link>
            <Link
              href="/senior"
              className="inline-flex items-center gap-2 rounded-lg bg-clinical-blue px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-800"
            >
              <PhoneCall className="h-4 w-4" aria-hidden="true" />
              Open Senior Voice Call
            </Link>
          </div>
        </div>
      </section>

      {/* Adherence Statistics */}
      <section aria-label="Today's adherence statistics" className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl border border-clinical-border bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-clinical-muted">Adherence</p>
          <p className="mt-1 text-2xl font-bold text-clinical-ink">{metrics.adherencePercentage}%</p>
          <p className="mt-0.5 text-xs text-clinical-muted">
            {metrics.takenCount} of {metrics.totalActiveDoses} verified doses
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-clinical-greenSoft/60 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-clinical-green">Taken</p>
          <p className="mt-1 text-2xl font-bold text-clinical-green">{metrics.takenCount}</p>
          <p className="mt-0.5 text-xs text-emerald-800">Confirmed today</p>
        </div>

        <div className="rounded-xl border border-blue-200 bg-clinical-blueSoft/60 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-clinical-blue">Pending</p>
          <p className="mt-1 text-2xl font-bold text-clinical-blue">{metrics.pendingCount}</p>
          <p className="mt-0.5 text-xs text-blue-900">Upcoming / awaiting</p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-clinical-amberSoft/70 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-clinical-amber">Delayed</p>
          <p className="mt-1 text-2xl font-bold text-clinical-amber">{metrics.delayedCount}</p>
          <p className="mt-0.5 text-xs text-amber-900">Schedule preserved</p>
        </div>

        <div className="col-span-2 rounded-xl border border-red-200 bg-clinical-redSoft/60 p-4 sm:col-span-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-clinical-red">
            Missed / Alert
          </p>
          <p className="mt-1 text-2xl font-bold text-clinical-red">
            {metrics.missedOrEscalatedCount}
          </p>
          <p className="mt-0.5 text-xs text-red-900">
            {metrics.unacknowledgedTotalCount} unread notices
          </p>
        </div>
      </section>

      {/* Main Grid: Today's Medication Schedule + Upcoming Reminders & Notifications */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Today's Medication Schedule */}
        <section className="rounded-xl border border-clinical-border bg-white p-5 shadow-sm lg:col-span-2">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-clinical-ink">Today&apos;s Medication Schedule</h2>
              <p className="text-xs text-clinical-muted">
                Only caregiver-verified medicines can initiate simulated voice reminders.
              </p>
            </div>
            <Link
              href="/setup"
              className="text-xs font-semibold text-clinical-blue hover:underline"
            >
              Manage schedule →
            </Link>
          </div>

          {scheduleRows.length === 0 ? (
            <div className="rounded-lg border border-dashed border-clinical-border p-6 text-center text-sm text-clinical-muted">
              No medications configured for this patient yet. Add and verify a medicine in Medication Setup.
            </div>
          ) : (
            <div className="space-y-3">
              {scheduleRows.map(({ schedule, medication, reminder }) => {
                const med = medication!;
                const isVerified = med.verifiedByCaregiver && schedule.active;
                const badgeStatus = !isVerified
                  ? 'unverified'
                  : reminder?.status ?? 'scheduled';

                return (
                  <div
                    key={schedule.id}
                    className={`rounded-xl border p-4 transition-colors ${
                      isVerified
                        ? 'border-clinical-border bg-white'
                        : 'border-dashed border-slate-300 bg-slate-50/70'
                    }`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-clinical-ink">
                            <Clock className="h-3.5 w-3.5 text-clinical-muted" aria-hidden="true" />
                            {formatTime12h(schedule.scheduledTime)}
                          </span>
                          <StatusBadge status={badgeStatus} />
                          {isVerified ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-clinical-green">
                              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              Caregiver Verified
                            </span>
                          ) : (
                            <span className="text-xs font-medium text-slate-500">
                              Blocked until verified
                            </span>
                          )}
                        </div>

                        <h3 className="text-base font-bold text-clinical-ink">
                          {med.name}{' '}
                          <span className="font-medium text-clinical-muted">
                            — {med.friendlyLabel}
                          </span>
                        </h3>

                        <p className="text-sm text-clinical-muted">
                          <strong className="text-clinical-ink">{med.dosage}</strong> ·{' '}
                          {mealRelationLabel(med.mealRelation)} · Visual cue:{' '}
                          <span className="italic">{med.visualDescription}</span>
                        </p>

                        {reminder?.transcript && (
                          <p className="text-xs text-slate-600">
                            Last response: &ldquo;{reminder.transcript}&rdquo; ({reminder.classifiedIntent})
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {isVerified ? (
                          <Link
                            href={`/senior?scheduleId=${encodeURIComponent(schedule.id)}`}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-clinical-lavenderSoft px-3.5 py-2 text-sm font-semibold text-clinical-lavender hover:bg-violet-100"
                          >
                            <PhoneCall className="h-4 w-4" aria-hidden="true" />
                            Simulate Call
                          </Link>
                        ) : (
                          <Link
                            href="/setup"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-clinical-border bg-white px-3.5 py-2 text-sm font-semibold text-clinical-ink hover:bg-slate-100"
                          >
                            Verify in Setup
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Column: Upcoming Reminders + Caregiver Notifications */}
        <div className="space-y-6">
          {/* Upcoming Reminders */}
          <section className="rounded-xl border border-clinical-border bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2">
              <CalendarClock className="h-5 w-5 text-clinical-blue" aria-hidden="true" />
              <h2 className="text-base font-bold text-clinical-ink">Upcoming Reminders</h2>
            </div>

            {upcomingRows.length === 0 ? (
              <div className="flex items-center gap-2 rounded-lg bg-clinical-greenSoft p-3 text-xs font-medium text-clinical-green">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                All verified doses for today have been processed.
              </div>
            ) : (
              <ul className="space-y-2.5">
                {upcomingRows.map(({ schedule, medication }) => (
                  <li
                    key={schedule.id}
                    className="flex items-center justify-between rounded-lg border border-clinical-border bg-slate-50/70 px-3 py-2.5"
                  >
                    <div>
                      <p className="text-sm font-semibold text-clinical-ink">
                        {medication!.friendlyLabel}
                      </p>
                      <p className="text-xs text-clinical-muted">
                        {formatTime12h(schedule.scheduledTime)} · {medication!.dosage}
                      </p>
                    </div>
                    <Link
                      href={`/senior?scheduleId=${encodeURIComponent(schedule.id)}`}
                      className="rounded-md bg-clinical-blue px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                    >
                      Call Now
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Caregiver Notifications */}
          <section className="rounded-xl border border-clinical-border bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="h-5 w-5 text-clinical-lavender" aria-hidden="true" />
                <h2 className="text-base font-bold text-clinical-ink">Caregiver Notifications</h2>
              </div>
              <Link href="/alerts" className="text-xs font-semibold text-clinical-blue hover:underline">
                View ledger →
              </Link>
            </div>

            <div className="space-y-2.5">
              {recentNotifications.map((alert) => (
                <div
                  key={alert.id}
                  className={`rounded-lg border p-3 text-xs ${
                    alert.priority === 'critical'
                      ? 'border-red-200 bg-clinical-redSoft/60'
                      : alert.priority === 'high'
                        ? 'border-amber-200 bg-clinical-amberSoft/70'
                        : 'border-clinical-border bg-slate-50/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-semibold text-clinical-ink">
                    <span>{alert.title}</span>
                    <span className="text-[11px] font-normal text-clinical-muted">
                      {formatIsoTimestamp(alert.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-clinical-muted">{alert.message}</p>
                  <p className="mt-1.5 rounded bg-white/80 px-2 py-1 font-mono text-[11px] text-slate-600">
                    {alert.simulatedWhatsAppMessage}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
