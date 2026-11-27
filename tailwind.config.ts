import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: { 950: "#050914", 900: "#0a1020", 850: "#0d1428", 800: "#111a33", 700: "#1a2547", 600: "#26345f" },
        panel: "#0b0f1a",
        line: "#1c2742",
        electric: { DEFAULT: "#3b82f6", 400: "#60a5fa", 300: "#93c5fd" },
        violet: { DEFAULT: "#8b5cf6", 400: "#a78bfa" },
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
    },
  },
  plugins: [],
} satisfies Config;
