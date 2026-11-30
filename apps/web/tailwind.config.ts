import type { Config } from "tailwindcss";

/** Design System Community Rep — paleta azul, dark por omissão. */
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: "#06152E",
        deep: "#0D274D",
        royal: "#2563EB",
        brand: {
          50: "#EFF6FF",
          100: "#DBEAFE",
          200: "#BFDBFE",
          300: "#93C5FD",
          400: "#60A5FA",
          500: "#3B82F6",
          600: "#2563EB",
          700: "#1D4ED8"
        },
        ink: "#F8FAFC",
        muted: "#A9BFE0",
        faint: "#7F94B8",
        line: "#1A3663",
        surface: "#0A1F3F",
        surface2: "#0D274D"
      },
      fontFamily: {
        sans: ["var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"]
      },
      borderRadius: {
        xl: "14px",
        "2xl": "18px",
        "3xl": "24px"
      },
      boxShadow: {
        card: "0 1px 0 rgba(255,255,255,0.04) inset, 0 18px 44px -12px rgba(1, 6, 20, 0.7)",
        lift: "0 1px 0 rgba(255,255,255,0.06) inset, 0 28px 60px -18px rgba(1, 6, 20, 0.85), 0 0 0 1px rgba(96,165,250,0.22)",
        glow: "0 0 0 1px rgba(59,130,246,0.35), 0 16px 44px -10px rgba(37,99,235,0.35)"
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "none" }
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" }
        }
      },
      animation: {
        "fade-up": "fade-up 0.5s ease both",
        shimmer: "shimmer 1.5s infinite"
      }
    }
  },
  plugins: []
};
export default config;
