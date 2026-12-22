import './globals.css';
import { Manrope } from 'next/font/google';
import { TopBar, BottomNav } from '@/components/Nav';
import { SITE, SLOGAN } from '@/config/site';

// "cyrillic-ext" is required for Mongolian Ө and Ү.
const font = Manrope({ subsets: ['latin', 'cyrillic', 'cyrillic-ext'], variable: '--font-sans', display: 'swap' });

export const metadata = {
  title: { default: `${SITE.name}: ЭЕШ Нийгмийн ухаан`, template: `%s | ${SITE.name}` },
  description: `${SLOGAN} ${SITE.description}`,
  manifest: '/manifest.json',
  icons: { icon: '/icons/icon-192.png', apple: '/icons/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: SITE.name, statusBarStyle: 'default' },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#eef4fb',
};

// Runs before first paint: resolves saved palette × mode (incl. System)
// to a data-theme attribute so there is no wrong-theme flash.
const themeBootstrap = `
(function () {
  try {
    var raw = localStorage.getItem('niigemdy-theme-v2');
    var p = raw ? JSON.parse(raw) : null;
    var palette = p && p.palette ? p.palette : 'code-blue';
    var mode = p && p.mode ? p.mode : 'light';
    if (mode === 'system') {
      mode = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    if (mode !== 'dark') mode = 'light';
    var valid = ['soft-red','soft-orange','soft-yellow','soft-green','code-blue','baby-blue','soft-purple','baby-pink'];
    if (valid.indexOf(palette) === -1) palette = 'code-blue';
    document.documentElement.setAttribute('data-theme', palette + '-' + mode);
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'code-blue-light');
  }
})();
`;

export default function RootLayout({ children }) {
  return (
    <html lang="mn" className={font.variable}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body>
        <TopBar />
        <main className="mx-auto max-w-3xl px-4 pb-28 pt-5 md:pb-12">{children}</main>
        <BottomNav />
      </body>
    </html>
  );
}
