import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { DawaiSunaoProvider } from '@/context/DawaiSunaoContext';
import { AppShell } from '@/components/AppShell';
import CaregiverDashboardPage from '@/app/page';
import MedicationSetupPage from '@/app/setup/page';
import SeniorVoicePage from '@/app/senior/page';
import AlertsAndLedgerPage from '@/app/alerts/page';
import { parsePrescriptionNoteLocally } from '@/lib/prescriptionParser';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(''),
}));

describe('UI & Fallback Behavior Tests', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders all four core screens without runtime errors', () => {
    const { rerender } = render(
      <DawaiSunaoProvider>
        <AppShell>
          <CaregiverDashboardPage />
        </AppShell>
      </DawaiSunaoProvider>
    );
    expect(screen.getByText(/Today's Medication Schedule/i)).toBeInTheDocument();
    expect(screen.getByText(/Demonstration Prototype/i)).toBeInTheDocument();

    rerender(
      <DawaiSunaoProvider>
        <AppShell>
          <MedicationSetupPage />
        </AppShell>
      </DawaiSunaoProvider>
    );
    expect(screen.getByText(/Medication Setup & Caregiver Verification/i)).toBeInTheDocument();

    rerender(
      <DawaiSunaoProvider>
        <AppShell>
          <SeniorVoicePage />
        </AppShell>
      </DawaiSunaoProvider>
    );
    expect(screen.getByText(/Senior Voice Assistant/i)).toBeInTheDocument();

    rerender(
      <DawaiSunaoProvider>
        <AppShell>
          <AlertsAndLedgerPage />
        </AppShell>
      </DawaiSunaoProvider>
    );
    expect(screen.getByText(/Adherence Ledger & Caregiver Alerts/i)).toBeInTheDocument();
  });

  it('switches spoken prompt language cleanly across Hindi, Tamil, and Indian English', () => {
    render(
      <DawaiSunaoProvider>
        <SeniorVoicePage />
      </DawaiSunaoProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getByText(/क्या आपने दवाई ले ली है\?/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'தமிழ்' }));
    expect(screen.getByText(/மருந்து சாப்பிட்டீர்களா\?/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'English (India)' }));
    expect(screen.getByText(/Have you taken it\?/i)).toBeInTheDocument();
  });

  it('handles missing browser microphone support gracefully and keeps fallback response buttons working', async () => {
    render(
      <DawaiSunaoProvider>
        <SeniorVoicePage />
      </DawaiSunaoProvider>
    );

    // Click mic when SpeechRecognition is unavailable in jsdom
    fireEvent.click(screen.getByRole('button', { name: /Tap to speak your response/i }));
    expect(
      await screen.findByText(/Voice microphone recognition is not supported/i)
    ).toBeInTheDocument();

    // Tap fallback button immediately
    fireEvent.click(screen.getByRole('button', { name: /Yes, I took it/i }));
    expect(await screen.findByText(/Classified Intent: TAKEN/i)).toBeInTheDocument();

    // End simulated call cleans active call badge (DEF-004)
    fireEvent.click(screen.getByRole('button', { name: /End Simulated Call/i }));
    expect(screen.queryByText(/Simulated Call Connected/i)).not.toBeInTheDocument();
  });

  it('parses prescription note deterministically without requiring an external AI key', () => {
    const draft = parsePrescriptionNoteLocally(
      'Glimepiride 1mg - 1 tablet before food at 08:30 AM daily for sugar'
    );
    expect(draft.name).toBe('Glimepiride 1mg');
    expect(draft.dosage).toBe('1 tablet');
    expect(draft.scheduledTime).toBe('08:30');
    expect(draft.mealRelation).toBe('before_food');
    expect(draft.friendlyLabel).toBe('Sugar medicine');
    expect(draft.source).toBe('deterministic-fallback');
  });
});
