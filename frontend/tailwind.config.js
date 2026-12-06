/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        cream: '#fffaf4',
        cocoa: '#573b32',
        rose: '#b86d67',
        blush: '#f5e4de',
        caramel: '#d8a56e',
        leaf: '#687e68'
      },
      fontFamily: {
        display: ['Georgia', 'serif'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif']
      },
      boxShadow: {
        soft: '0 16px 45px rgba(87, 59, 50, 0.09)'
      }
    }
  },
  plugins: []
};
