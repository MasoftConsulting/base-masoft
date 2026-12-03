import type { Config } from 'tailwindcss';

export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#1A1A1A',
        sand: { DEFAULT: '#F7F6F3', dark: '#EFEDE8' },
        muted: '#8C8C8C',
        // Bleu MASOFT (logo) : 600 = couleur principale, 800 = croisement des deux M
        brand: {
          50: '#EEF6FB',
          100: '#D6E9F5',
          200: '#ADD3EA',
          300: '#75B4DB',
          400: '#3A92C7',
          500: '#0F7DBA',
          600: '#006DAA',
          700: '#005D91',
          800: '#004A75',
          900: '#003352',
          950: '#00213A',
        },
        steel: '#6D6E71', // gris « SOFT CONSULTING »
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        'fade-up': { from: { opacity: '0', transform: 'translateY(12px)' }, to: { opacity: '1', transform: 'none' } },
        drift: { '0%,100%': { transform: 'translate3d(0,0,0)' }, '50%': { transform: 'translate3d(0,-14px,0)' } },
      },
      animation: {
        'fade-up': 'fade-up .6s cubic-bezier(.2,.7,.2,1) both',
        drift: 'drift 12s ease-in-out infinite',
      },
      boxShadow: {
        card: '0 1px 2px rgba(0,0,0,0.03), 0 4px 16px rgba(0,0,0,0.03)',
        lift: '0 2px 4px rgba(0,0,0,0.04), 0 12px 32px rgba(0,0,0,0.07)',
      },
    },
  },
  plugins: [],
} satisfies Config;
