import './globals.css';
import { Manrope } from 'next/font/google';
import { TopBar, BottomNav } from '@/components/Nav';
import { SITE, SLOGAN } from '@/config/site';
import { AuthProvider } from '@/lib/auth-client';

// Cyrillic support for Mongolian Ө and Ү.
const font = Manrope({
  subsets: ['latin', 'cyrillic', 'cyrillic-ext'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata = {
  title: {
    default: `${SITE.name}: ЭЕШ Нийгмийн ухаан`,
    template: `%s | ${SITE.name}`,
  },
  description: `${SLOGAN} ${SITE.description}`,
  manifest: '/manifest.json',
  icons: {
    icon: '/icons/icon-192.png',
    apple: '/icons/apple-touch-icon.png',
  },
  appleWebApp: {
    capable: true,
    title: SITE.name,
    statusBarStyle: 'default',
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#effaff',
};

// Seven-palette theme system.
const PALETTES = {
  'soft-red': {
    light: '#fff1f1',
    accent: '#f47174',
    darkAccent: '#a30000',
  },
  'soft-orange': {
    light: '#fff5ed',
    accent: '#ffab75',
    darkAccent: '#ff8000',
  },
  'soft-yellow': {
    light: '#fffbea',
    accent: '#fff5c2',
    darkAccent: '#ffe100',
  },
  'soft-green': {
    light: '#f3faeb',
    accent: '#b6e090',
    darkAccent: '#00bd7b',
  },
  'baby-blue': {
    light: '#effaff',
    accent: '#c2feff',
    darkAccent: '#00bcf0',
  },
  'soft-purple': {
    light: '#f6f1ff',
    accent: '#ccb8ff',
    darkAccent: '#7100c2',
  },
  'baby-pink': {
    light: '#fff1f6',
    accent: '#ffc7da',
    darkAccent: '#ff4d9d',
  },
};

// Prevent incorrect theme flash before first paint.
const themeBootstrap = `
(function () {
  try {
    var raw = localStorage.getItem('niigemdy-theme-v5');
    var p = raw ? JSON.parse(raw) : null;

    var palette = p && p.palette ? p.palette : 'baby-blue';
    var mode = p && p.mode ? p.mode : 'light';

    if (!PALETTES[palette]) palette = 'baby-blue';

    if (mode === 'system') {
      mode = window.matchMedia(
        '(prefers-color-scheme: dark)'
      ).matches ? 'dark' : 'light';
    }

    if (mode !== 'dark') mode = 'light';

    var pal = PALETTES[palette];
    var isDark = mode === 'dark';
    var accent = isDark ? pal.darkAccent : pal.accent;
    var accentText = isDark
      ? '#ffffff'
      : (palette === 'soft-yellow' || palette === 'baby-blue'
          ? '#171717'
          : '#171717');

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

    r.style.setProperty(
      '--accent-soft',
      isDark ? accent + '26' : accent + '55'
    );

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
        <script
          dangerouslySetInnerHTML={{
            __html: `var PALETTES = ${JSON.stringify(PALETTES)}; ${themeBootstrap}`,
          }}
        />
      </head>

      <body>
        <AuthProvider>
          <TopBar />
          <main className="mx-auto max-w-3xl px-4 pb-28 pt-5 md:pb-12">
            {children}
          </main>
          <BottomNav />
        </AuthProvider>
      </body>
    </html>
  );
}
