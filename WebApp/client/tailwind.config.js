/** @type {import('tailwindcss').Config} */
module.exports = {
  // CRUCIAL: This line tells Tailwind where to find and scan your React component files 
  // so it knows which utility classes to include in the final CSS bundle.
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
}
