/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx}',
    './components/**/*.{js,jsx}',
    './config/**/*.js', // level colours live in config/site.js
  ],
  theme: {
    extend: {
      fontFamily: { sans: ['var(--font-sans)', 'system-ui', 'Segoe UI', 'Arial', 'sans-serif'] },
      colors: { ink: '#2d2a45', canvas: '#faf7ff' },
    },
  },
  plugins: [],
};
