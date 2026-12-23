import type { Metadata } from 'next';
import { Geist_Mono, Manrope } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-manrope',
  display: 'swap',
});

const geistMono = Geist_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-geist-mono',
  display: 'swap',
});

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
    <html
      lang="en"
      className={`${manrope.variable} ${geistMono.variable} emc-theme`}
    >
      <body>{children}</body>
    </html>
  );
}
