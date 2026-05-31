/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  corePlugins: { preflight: false },
  theme: {
    extend: {
      colors: {
        panel: '#0b0c0f',
        accent: '#22c55e',
      },
    },
  },
  plugins: [],
}
