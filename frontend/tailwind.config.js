/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: {
          base: '#0d0f17',
          card: '#141720',
          elevated: '#1a1d2e',
        },
        border: {
          DEFAULT: '#1e2130',
          active: '#2d3250',
        },
        buy: {
          DEFAULT: '#00c07f',
          dim: '#00c07f22',
          text: '#00e696',
        },
        sell: {
          DEFAULT: '#e84545',
          dim: '#e8454522',
          text: '#ff6b6b',
        },
        strong: '#f5a623',
        medium: '#4f8ef7',
        accent: '#4f8ef7',
        muted: '#6b7280',
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Fira Code', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
}
