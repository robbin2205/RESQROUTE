/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#070B14',
          900: '#0B1120',
          800: '#111C35',
          700: '#1A294C',
        },
        charcoal: {
          900: '#121824',
          800: '#1E293B',
          700: '#334155',
          600: '#475569',
        },
        emergency: {
          red: '#EF4444',
          redDark: '#DC2626',
          redGlow: 'rgba(239, 68, 68, 0.25)',
          blue: '#3B82F6',
          blueDark: '#2563EB',
          blueGlow: 'rgba(59, 130, 246, 0.25)',
          green: '#10B981',
          amber: '#F59E0B',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace']
      }
    },
  },
  plugins: [],
}

