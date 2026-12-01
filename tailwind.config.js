/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: '#075B43',
        citizen: {
          DEFAULT: '#13845B',
          dark: '#075B43',
          light: '#E6F5E8',
        },
        municipal: {
          DEFAULT: '#3187D5',
          dark: '#1E5FA3',
          light: '#EBF4FC',
        },
        field: {
          DEFAULT: '#F39C32',
          dark: '#C97A16',
          light: '#FEF5E7',
        },
        accentPurple: '#7961B5',
        surface: '#F5F7F6',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      minHeight: {
        touch: '44px',
      },
      minWidth: {
        touch: '44px',
      },
    },
  },
  plugins: [],
};
