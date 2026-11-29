'use client';

import React from 'react';
import { ReminderStatus } from '@/types/domain';

interface StatusBadgeProps {
  status: ReminderStatus | 'unverified';
}

const BADGE_STYLES: Record<ReminderStatus | 'unverified', { label: string; classes: string }> = {
  completed: {
    label: 'Taken',
    classes: 'bg-clinical-greenSoft text-clinical-green border-emerald-200',
  },
  delayed: {
    label: 'Delayed',
    classes: 'bg-clinical-amberSoft text-clinical-amber border-amber-200',
  },
  scheduled: {
    label: 'Pending',
    classes: 'bg-clinical-blueSoft text-clinical-blue border-blue-200',
  },
  ringing: {
    label: 'Calling Now',
    classes: 'bg-clinical-lavenderSoft text-clinical-lavender border-violet-200',
  },
  awaiting_response: {
    label: 'Callback Retry',
    classes: 'bg-clinical-amberSoft text-clinical-amber border-amber-200',
  },
  escalated: {
    label: 'Alert Escalated',
    classes: 'bg-clinical-redSoft text-clinical-red border-red-200',
  },
  missed: {
    label: 'Missed',
    classes: 'bg-clinical-redSoft text-clinical-red border-red-200',
  },
  unverified: {
    label: 'Unverified Draft',
    classes: 'bg-slate-100 text-slate-600 border-slate-300',
  },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const style = BADGE_STYLES[status] ?? BADGE_STYLES.scheduled;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style.classes}`}
    >
      {style.label}
    </span>
  );
}
