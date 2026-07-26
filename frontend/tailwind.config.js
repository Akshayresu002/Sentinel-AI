/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        cyber: {
          bg: "#0b0f19",       // Deep dark space blue
          panel: "#131c2e",    // Slate panel background
          border: "#1e293b",   // Border line
          primary: "#06b6d4",  // Cyan alert / emphasis
          success: "#10b981",  // Emerald safe / healthy
          warning: "#f59e0b",  // Amber caution
          danger: "#ef4444",   // Crimson danger / threat
          text: "#f8fafc",     // Off-white text
          muted: "#94a3b8"     // Slate gray muted text
        }
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"]
      }
    },
  },
  plugins: [],
}
