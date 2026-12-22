import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Eedhal Trust — Sidhalamadaindha Kovilgal Meetka & Daily Annadhanam',
  description:
    'Eedhal Trust (Eethal Trust) is dedicated to Sidhalamadaindha Kovilgal Meetka (restoring dilapidated ancient temples) and serving daily Annadhanam to 100+ people.',
};

interface RootLayoutProps {
  readonly children: ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
