/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class', '[data-theme="sombre"]'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter Variable', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif']
      },
      colors: {
        brand: {
          50: '#e7f1ea',
          100: '#d3e7db',
          500: '#2e7d55',
          600: '#276b49',
          700: '#1d5c3b',
          800: '#164832'
        }
      }
    }
  },
  plugins: []
};
