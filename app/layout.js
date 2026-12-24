import './globals.css';
import { Manrope } from 'next/font/google';
import { TopBar, BottomNav } from '@/components/Nav';
import { SITE, SLOGAN } from '@/config/site';
import { AuthProvider } from '@/lib/auth-client';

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
  themeColor: '#effaff',
};

// Runs before first paint: resolves saved palette × mode (incl. System)
// and writes the theme's CSS variables directly — same math as lib/theme.js
// (PALETTES × Light/Dark/System) so there is no wrong-theme flash.
// Mirrors the 7-palette v5 system in lib/theme.js.
const PALETTES = {
  'soft-red':    { light: '#fff1f1', accent: '#e8525a', accentText: '#ffffff', darkAccent: '#ff5d61' },
  'soft-orange': { light: '#fff5ed', accent: '#ff8c42', accentText: '#ffffff', darkAccent: '#ff9a4d' },
  'soft-yellow': { light: '#fffbea', accent: '#f5c400', accentText: '#171717', darkAccent: '#ffdf3d' },
  'soft-green':  { light: '#f3faeb', accent: '#4caf6e', accentText: '#ffffff', darkAccent: '#2ecc77' },
  'baby-blue':   { light: '#effaff', accent: '#0aa2c0', accentText: '#ffffff', darkAccent: '#38c6f5' },
  'soft-purple': { light: '#f6f1ff', accent: '#9d7bff', accentText: '#ffffff', darkAccent: '#a585ff' },
  'baby-pink':   { light: '#fff1f6', accent: '#ff77b2', accentText: '#ffffff', darkAccent: '#ff6fb3' },
};
const themeBootstrap = `
(function () {
  try {
    var raw = localStorage.getItem('niigemdy-theme-v5');
    var p = raw ? JSON.parse(raw) : null;
    var palette = p && p.palette ? p.palette : 'baby-blue';
    var mode = p && p.mode ? p.mode : 'light';
    if (mode === 'system') {
      mode = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    if (mode !== 'dark') mode = 'light';
    if (!PALETTES[palette]) palette = 'baby-blue';
    var pal = PALETTES[palette];
    var isDark = mode === 'dark';
    var accent = isDark ? pal.darkAccent : pal.accent;
    var accentText = isDark ? '#ffffff' : pal.accentText;
    var bg = isDark ? '#191b20' : pal.light;
    var r = document.documentElement;
    r.setAttribute('data-theme', palette + '-' + mode);
    r.style.setProperty('--bg', bg);
    r.style.setProperty('--accent', accent);
    r.style.setProperty('--text', isDark ? '#f4f5f7' : '#171717');
    r.style.setProperty('--muted', isDark ? '#b7bbc4' : '#55565b');
    r.style.setProperty('--surface', isDark ? '#22252b' : '#ffffff');
    r.style.setProperty('--surface-2', isDark ? '#2b2f37' : '#f7f7f8');
    r.style.setProperty('--border', isDark ? '#383c45' : '#e9e9ec');
    r.style.setProperty('--accent-soft', isDark ? accent + '26' : accent + '2e');
    r.style.setProperty('--accent-text', accentText);
    r.style.setProperty('--accent-contrast', accentText);
    r.style.colorScheme = isDark ? 'dark' : 'light';
  } catch (e) {}
})();
`;

export default function RootLayout({ children }) {
  return (
    <html lang="mn" className={font.variable}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body>
        <AuthProvider>
          <TopBar />
          <main className="mx-auto max-w-3xl px-4 pb-28 pt-5 md:pb-12">{children}</main>
          <BottomNav />
        </AuthProvider>
      </body>
    </html>
  );
}
