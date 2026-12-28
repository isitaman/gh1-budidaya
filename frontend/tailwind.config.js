/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        kelly:   { DEFAULT: '#64A70B', dark: '#558C09', soft: '#EAF4DC' },
        royal:   { DEFAULT: '#0C5D25', dark: '#084319', soft: '#E2EEE6' },
        mustard: { DEFAULT: '#E5A403', dark: '#8A5B0F', soft: '#FCF1D8' },
        ochre:   { DEFAULT: '#C68021', dark: '#8A5B0F', soft: '#F7ECDD' },
        leaf:    { 100: '#7BE400', 300: '#42C606', 500: '#1E9E00' },
        flame:   '#FF6600',
        ink:     '#1F2A24',
        mist:    '#5B6B60',
        canvas:  '#F4F6F1',
        line:    '#E2E8DC',
      },
      fontFamily: {
        heading: ['Figtree', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans:    ['Heebo', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
