import type { Metadata } from 'next';
import './globals.css';
import { DawaiSunaoProvider } from '@/context/DawaiSunaoContext';
import { AppShell } from '@/components/AppShell';

export const metadata: Metadata = {
  title: 'DawaiSunao — Voice Medication Care Assistant',
  description:
    'Voice-first medication adherence assistant for elderly Indians and their caregivers (Demonstration Prototype).',
  icons: {
    icon: '/icon.svg',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-clinical-bg text-clinical-ink">
        <DawaiSunaoProvider>
          <AppShell>{children}</AppShell>
        </DawaiSunaoProvider>
      </body>
    </html>
  );
}
