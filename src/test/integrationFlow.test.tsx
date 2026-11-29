import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { DawaiSunaoProvider } from '@/context/DawaiSunaoContext';
import CaregiverDashboardPage from '@/app/page';
import MedicationSetupPage from '@/app/setup/page';
import SeniorVoicePage from '@/app/senior/page';
import AlertsAndLedgerPage from '@/app/alerts/page';
import { STORAGE_KEY } from '@/lib/storage';

let mockSearchScheduleId: string | null = null;

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(mockSearchScheduleId ? `scheduleId=${mockSearchScheduleId}` : ''),
}));

describe('DawaiSunao Integration Flows (Caregiver -> Setup -> Voice -> Ledger -> Persistence)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockSearchScheduleId = null;
  });

  it('1 & 2 & 3. Caregiver can register a senior, add a verified medicine, and unverified drafts remain blocked', async () => {
    render(
      <DawaiSunaoProvider>
        <MedicationSetupPage />
      </DawaiSunaoProvider>
    );

    // Register a new senior
    fireEvent.change(screen.getByLabelText(/Senior Full Name/i), {
      target: { value: 'Ramesh Iyer' },
    });
    fireEvent.change(screen.getByLabelText(/Preferred Spoken Greeting/i), {
      target: { value: 'Appa' },
    });
    fireEvent.change(screen.getByLabelText(/^Age \*/i), {
      target: { value: '75' },
    });
    fireEvent.change(screen.getByLabelText(/Preferred Language/i), {
      target: { value: 'ta-IN' },
    });
    fireEvent.change(screen.getByLabelText(/Caregiver Name/i), {
      target: { value: 'Karthik Iyer' },
    });
    fireEvent.change(screen.getByLabelText(/Caregiver Contact Phone/i), {
      target: { value: '+91 98400 11223' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Register Senior Profile/i }));

    expect(await screen.findByText(/Registered Ramesh Iyer/i)).toBeInTheDocument();

    // Add an UNVERIFIED medicine first
    fireEvent.change(screen.getByLabelText(/Medication Name/i), {
      target: { value: 'Unverified Draft Pill' },
    });
    fireEvent.change(screen.getByLabelText(/Prescribed Dosage/i), {
      target: { value: '1 tablet' },
    });
    fireEvent.change(screen.getByLabelText(/Reminder Time/i), {
      target: { value: '09:30' },
    });
    fireEvent.change(screen.getByLabelText(/Caregiver-Confirmed Visual Description/i), {
      target: { value: 'Yellow round tablet' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Save Medication Entry/i }));
    expect(
      await screen.findByText(/Reminders remain blocked until you mark it verified below/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Unverified · Reminders Blocked/i)).toBeInTheDocument();

    // Add a VERIFIED medicine
    fireEvent.change(screen.getByLabelText(/Medication Name/i), {
      target: { value: 'Telmisartan 40mg' },
    });
    fireEvent.change(screen.getByLabelText(/Spoken Label for Senior/i), {
      target: { value: 'BP Tablet' },
    });
    fireEvent.change(screen.getByLabelText(/Prescribed Dosage/i), {
      target: { value: '1 tablet' },
    });
    fireEvent.change(screen.getByLabelText(/Reminder Time/i), {
      target: { value: '08:30' },
    });
    fireEvent.change(screen.getByLabelText(/Caregiver-Confirmed Visual Description/i), {
      target: { value: 'White oblong tablet in red strip' },
    });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /Save Medication Entry/i }));

    expect(await screen.findByText(/Saved and verified "Telmisartan 40mg"/i)).toBeInTheDocument();
    expect(screen.getByText(/Verified · Reminder Active/i)).toBeInTheDocument();
  });

  it('4, 5 & 6. Initiating reminder and submitting senior voice response updates adherence ledger', async () => {
    render(
      <DawaiSunaoProvider>
        <SeniorVoicePage />
        <AlertsAndLedgerPage />
      </DawaiSunaoProvider>
    );

    // Start simulated call on default pending medicine (Amlodipine 5mg)
    fireEvent.click(screen.getByRole('button', { name: /Start Simulated Call/i }));
    expect(await screen.findByText(/Simulated Call Connected/i)).toBeInTheDocument();

    // Send Hinglish natural language response via text simulator
    const input = screen.getByLabelText(/Type or test a spoken response/i);
    fireEvent.change(input, { target: { value: 'Haan, le li.' } });
    fireEvent.click(screen.getByRole('button', { name: /Send Response/i }));

    expect(await screen.findByText(/Classified Intent: TAKEN/i)).toBeInTheDocument();
    expect(screen.getByText(/Adherence Confirmation Receipt/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Amlodipine 5mg \(1 tablet\)/i).length).toBeGreaterThan(0);
  });

  it('7. Health concern generates high-priority caregiver alert visible on Dashboard and Alerts views', async () => {
    render(
      <DawaiSunaoProvider>
        <SeniorVoicePage />
        <CaregiverDashboardPage />
      </DawaiSunaoProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Start Simulated Call/i }));
    fireEvent.click(screen.getByRole('button', { name: /Simulate: Health Concern/i }));

    expect(await screen.findByText(/Classified Intent: HEALTH_CONCERN/i)).toBeInTheDocument();
    expect(screen.getByText(/Critical Health Concern/i)).toBeInTheDocument();
    expect(
      screen.getAllByText(/URGENT: Health Concern Reported by Amma/i).length
    ).toBeGreaterThan(0);
  });

  it('8. Two no-response attempts trigger caregiver escalation alert', async () => {
    render(
      <DawaiSunaoProvider>
        <SeniorVoicePage />
        <AlertsAndLedgerPage />
      </DawaiSunaoProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Start Simulated Call/i }));

    // Attempt 1
    fireEvent.click(screen.getByRole('button', { name: /Simulate: No Response/i }));
    expect(await screen.findByText(/Classified Intent: UNCONFIRMED/i)).toBeInTheDocument();
    expect(screen.queryByText(/Missed Dose Escalation/i)).not.toBeInTheDocument();

    // Attempt 2
    fireEvent.click(screen.getByRole('button', { name: /Simulate: No Response/i }));
    expect(await screen.findByText(/Missed Dose Escalation: Blood pressure medicine/i)).toBeInTheDocument();
  });

  it('9. LocalStorage retains caregiver updates and adherence events across full remount (refresh)', async () => {
    const firstRender = render(
      <DawaiSunaoProvider>
        <SeniorVoicePage />
      </DawaiSunaoProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Start Simulated Call/i }));
    fireEvent.click(screen.getByRole('button', { name: /Simulate: Health Concern/i }));

    await waitFor(() => {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      expect(saved).toBeTruthy();
      expect(saved!).toContain('HEALTH_CONCERN');
    });

    firstRender.unmount();

    // Simulate full browser reload with fresh provider mount
    render(
      <DawaiSunaoProvider>
        <AlertsAndLedgerPage />
      </DawaiSunaoProvider>
    );

    expect(await screen.findByText(/URGENT: Health Concern Reported by Amma/i)).toBeInTheDocument();
  });
});
