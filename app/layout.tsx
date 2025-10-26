import type { Metadata } from 'next';
import { SessionProvider } from 'next-auth/react';
import { Inter } from 'next/font/google';
import { DataStreamProvider } from '@/components/data-stream-provider';
import './globals.css';

const inter = Inter({
  subsets: ['latin', 'cyrillic'],
  variable: '--font-inter',
});

export const metadata: Metadata = {
  title: 'Avrora',
  description: 'Спроси Аврору',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru">
      <body className={`${inter.variable} antialiased`}>
        <SessionProvider>
          <DataStreamProvider>{children}</DataStreamProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
