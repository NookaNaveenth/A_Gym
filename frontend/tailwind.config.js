/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#09090B',
          900: '#121216',
          800: '#18181D',
          700: '#27272A',
        },
        gold: {
          400: '#F5C542',
          500: '#D4AF37',
          600: '#B59024',
        },
        pulse: {
          bg: '#0b0d10',
          surface: '#14181f',
          elevated: '#1c222c',
          lime: '#d4ff00',
          muted: '#9aa3b2',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', '"Barlow Condensed"', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

