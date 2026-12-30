/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#040814',
          900: '#070D1F',
          800: '#0C1530',
          700: '#132044',
        },
        electric: {
          500: '#2563EB',
          400: '#3B82F6',
          300: '#60A5FA',
        },
        cyan: {
          500: '#06B6D4',
          400: '#22D3EE',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 40px -10px rgba(34, 211, 238, 0.35)',
        'glow-blue': '0 0 48px -12px rgba(37, 99, 235, 0.5)',
      },
    },
  },
  plugins: [],
};
