import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';

import { AccountProvider } from '@/components/Account';
import { Frame } from '@/components/Frame';
import { MyWordsProvider } from '@/components/MyWords';
import { accountsReady } from '@/lib/server/db';
import { siteUrl } from '@/lib/site';

import './globals.css';

// One typeface in two files. The Latin one has no Greek letters, so those come from the second.
const latin = localFont({ src: '../node_modules/@fontsource-variable/commissioner/files/commissioner-latin-flar-normal.woff2', variable: '--latin', weight: '100 900' });
const greek = localFont({ src: '../node_modules/@fontsource-variable/commissioner/files/commissioner-greek-flar-normal.woff2', variable: '--greek', weight: '100 900' });

const description = 'Type Greek with English letters and get it back in proper Greek, with every accent. It knows whether you type by sound, by look or by keys.';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: 'Tonos: Greeklish to proper Greek', template: '%s | Tonos' },
  description,
  openGraph: { title: 'Write Greeklish. Get proper Greek.', description, siteName: 'Tonos', type: 'website' },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = { themeColor: '#ffffff' };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${latin.variable} ${greek.variable}`}>
      <body>
        <AccountProvider available={accountsReady}>
          <MyWordsProvider>
            <Frame>{children}</Frame>
          </MyWordsProvider>
        </AccountProvider>
      </body>
    </html>
  );
}
