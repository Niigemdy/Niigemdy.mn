import './globals.css';
import { Manrope } from 'next/font/google';
import { TopBar, BottomNav } from '@/components/Nav';
import { SITE } from '@/config/site';

// "cyrillic-ext" is required for Mongolian Ө and Ү.
const font = Manrope({ subsets: ['latin', 'cyrillic', 'cyrillic-ext'], variable: '--font-sans', display: 'swap' });

export const metadata = {
  title: { default: `${SITE.name}: ЭЕШ Нийгмийн ухаан`, template: `%s | ${SITE.name}` },
  description: SITE.description,
  manifest: '/manifest.json',
  icons: { icon: '/icons/icon-192.png', apple: '/icons/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: SITE.name, statusBarStyle: 'default' },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#faf7ff',
};

export default function RootLayout({ children }) {
  return (
    <html lang="mn" className={font.variable}>
      <body>
        <TopBar />
        <main className="mx-auto max-w-3xl px-4 pb-28 pt-5 md:pb-12">{children}</main>
        <BottomNav />
      </body>
    </html>
  );
}
