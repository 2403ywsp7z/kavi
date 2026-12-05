/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        kavi: {
          bg: '#0A0A0A',
          sidebar: '#101010',
          card: '#121212',
          elevated: '#171717',
          border: '#262626',
          'border-subtle': '#1C1C1C',
          text: '#F2F2F2',
          muted: '#9A9A9A',
          dim: '#666666',
          accent: '#E8602C',
          glow: '#FF7A2E',
          success: '#8FE3B0',
          error: '#D2543F',
        },
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['"DM Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        'kavi-glow': '0 0 40px -10px rgba(255, 122, 46, 0.28)',
        'kavi-card': '0 1px 0 0 rgba(255, 255, 255, 0.03) inset',
      },
    },
  },
  plugins: [],
};
