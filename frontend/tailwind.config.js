/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: '#0B0F19',
        card: '#121826',
        primary: '#3B82F6', // Blue
        warning: '#EAB308', // Yellow
        danger: '#EF4444', // Red
        success: '#22C55E', // Green
      }
    },
  },
  plugins: [],
}
