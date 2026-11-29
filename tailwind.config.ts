import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        clinical: {
          bg: '#F7F8FA',
          surface: '#FFFFFF',
          border: '#E2E8F0',
          ink: '#0F172A',
          muted: '#475569',
          blue: '#1D4ED8',
          blueSoft: '#EFF6FF',
          lavender: '#6D28D9',
          lavenderSoft: '#F3EEFE',
          green: '#047857',
          greenSoft: '#ECFDF5',
          amber: '#B45309',
          amberSoft: '#FFFBEB',
          red: '#B91C1C',
          redSoft: '#FEF2F2',
        },
      },
      fontFamily: {
        sans: ['var(--font-plus-jakarta)', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
