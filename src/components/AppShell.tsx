'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BellRing,
  ClipboardCheck,
  LayoutDashboard,
  Mic,
  Pill,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { useDawaiSunao } from '@/context/DawaiSunaoContext';
import { LANGUAGE_META } from '@/lib/uiLabels';

const NAV_ITEMS = [
  { href: '/', label: 'Caregiver', icon: LayoutDashboard },
  { href: '/setup', label: 'Medication Setup', icon: ClipboardCheck },
  { href: '/senior', label: 'Senior Voice', icon: Mic },
  { href: '/alerts', label: 'Ledger & Alerts', icon: BellRing },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { state, activePatient, metrics, selectPatient, resetDemo } = useDawaiSunao();

  return (
    <div className="min-h-screen flex flex-col bg-clinical-bg text-clinical-ink">
      {/* Prototype Disclosure Bar */}
      <div className="border-b border-clinical-border bg-white px-4 py-1.5 text-xs text-clinical-muted">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded bg-clinical-lavenderSoft px-2 py-0.5 font-semibold text-clinical-lavender">
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              Demonstration Prototype
            </span>
            <span>
              Local browser storage, simulated voice reminders, and simulated WhatsApp logs. Not for live clinical use.
            </span>
          </div>
          <button
            type="button"
            onClick={resetDemo}
            className="inline-flex items-center gap-1 rounded-md border border-clinical-border bg-slate-50 px-2.5 py-1 font-medium text-clinical-ink hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-clinical-blue"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Reset Demo Data
          </button>
        </div>
      </div>

      {/* Primary Header */}
      <header className="sticky top-0 z-30 border-b border-clinical-border bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-clinical-blue text-white shadow-sm">
              <Pill className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <span className="block text-lg font-bold tracking-tight text-clinical-ink">
                DawaiSunao
              </span>
              <span className="block text-xs text-clinical-muted">
                Voice Medication Care
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              const showBadge =
                item.href === '/alerts' && metrics.unacknowledgedCriticalCount > 0;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-clinical-blueSoft text-clinical-blue'
                      : 'text-clinical-muted hover:bg-slate-100 hover:text-clinical-ink'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                  {showBadge && (
                    <span className="ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-clinical-red px-1.5 text-xs font-bold text-white">
                      {metrics.unacknowledgedCriticalCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Active Patient Switcher */}
          <div className="flex min-w-0 items-center justify-end gap-2">
            <label htmlFor="active-patient-select" className="sr-only">
              Active Senior Profile
            </label>
            <select
              id="active-patient-select"
              value={activePatient.id}
              onChange={(e) => selectPatient(e.target.value)}
              className="w-full max-w-[165px] truncate rounded-lg border border-clinical-border bg-white px-2.5 py-1.5 text-sm font-medium text-clinical-ink shadow-sm focus:border-clinical-blue focus:outline-none focus:ring-2 focus:ring-clinical-blue/20 sm:max-w-[260px] sm:px-3"
            >
              {state.patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.preferredGreetingName} · {p.name} ({LANGUAGE_META[p.preferredLanguage].shortLabel})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Mobile Navigation (docked inside sticky header to avoid overlapping content) */}
        <nav
          aria-label="Mobile navigation"
          className="border-t border-clinical-border bg-white md:hidden"
        >
          <div className="grid grid-cols-4">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              const showBadge =
                item.href === '/alerts' && metrics.unacknowledgedCriticalCount > 0;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative flex flex-col items-center justify-center gap-1 py-2 text-xs font-semibold ${
                    isActive ? 'bg-clinical-blueSoft/60 text-clinical-blue' : 'text-clinical-muted'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label.split(' ')[0]}</span>
                  {showBadge && (
                    <span className="absolute right-3 top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-clinical-red px-1 text-[10px] font-bold text-white">
                      {metrics.unacknowledgedCriticalCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-10">
        {children}
      </main>
    </div>
  );
}
