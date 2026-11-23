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
        charcoal: {
          50: '#F4F4F5',
          100: '#E4E4E7',
          200: '#D4D4D8',
          300: '#A1A1AA',
          400: '#71717A',
          500: '#52525B',
          600: '#3F3F46',
          700: '#27272A',
          800: '#1F1F23',
          900: '#18181B', // Primary Charcoal
          950: '#09090B',
        },
        navy: {
          50: '#F0F4F8',
          100: '#D9E2EC',
          200: '#BCCCDC',
          300: '#9FB3C8',
          400: '#627D98',
          500: '#486581',
          600: '#334E68',
          700: '#243B53',
          800: '#102A43',
          900: '#0F172A', // Primary Dark Navy
          950: '#070C18',
        },
        ivory: {
          50: '#FFFFFF',
          100: '#FDFBF7', // Primary Warm Ivory
          200: '#F7F4EE',
          300: '#EBE5D8', // Card Border Ivory
          400: '#E2DAC8',
          500: '#D4C9B2',
          600: '#BDB095',
          700: '#9E9075',
          800: '#7F7257',
          900: '#5F543C',
        },
        gold: {
          50: '#F9F6F0',
          100: '#F3ECE0',
          200: '#E5D5BC',
          300: '#D8C29D',
          400: '#C5A880', // Restrained Gold Accent
          500: '#B39568', // Deep Restrained Gold
          600: '#A08154',
          700: '#83673F',
          800: '#654E2E',
          900: '#49371E',
        },
        border: {
          card: '#EBE5D8',
        },
      },
      fontFamily: {
        serif: ['Georgia', 'Cambria', '"Times New Roman"', 'serif'],
        sans: [
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          '"Helvetica Neue"',
          'Arial',
          'sans-serif',
        ],
      },
      boxShadow: {
        luxury: '0 4px 20px -2px rgba(15, 23, 42, 0.05), 0 2px 6px -1px rgba(15, 23, 42, 0.03)',
        'luxury-lg': '0 10px 30px -4px rgba(15, 23, 42, 0.08), 0 4px 12px -2px rgba(15, 23, 42, 0.04)',
        'gold-glow': '0 0 15px -3px rgba(197, 168, 128, 0.35)',
      },
    },
  },
  plugins: [],
};

export default config;
