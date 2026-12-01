import type { Config } from "tailwindcss";

/** Design System Community Rep — carvão + azul néon (identidade CR, dez. 2026). */
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: "#121316",
        deep: "#17191F",
        royal: "#2E5BFF",
        brand: {
          50: "#F5F8FF",
          100: "#E3EAFF",
          200: "#C9D6FF",
          300: "#A9C0FF",
          400: "#7C9BFF",
          500: "#4F78FF",
          600: "#2E5BFF",
          700: "#1F44E0"
        },
        ink: "#F5F8FF",
        muted: "#B9C1D3",
        faint: "#8A92A6",
        line: "#262A33",
        surface: "#15171C",
        surface2: "#1B1D24"
      },
      fontFamily: {
        sans: ["var(--font-archivo)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-archivo)", "ui-sans-serif", "system-ui", "sans-serif"]
      },
      borderRadius: {
        xl: "14px",
        "2xl": "18px",
        "3xl": "24px"
      },
      boxShadow: {
        card: "0 1px 0 rgba(255,255,255,0.04) inset, 0 18px 44px -12px rgba(0, 0, 0, 0.6)",
        lift: "0 1px 0 rgba(255,255,255,0.06) inset, 0 28px 60px -18px rgba(0, 0, 0, 0.75), 0 0 0 1px rgba(46,91,255,0.35)",
        glow: "0 0 0 1px rgba(46,91,255,0.45), 0 16px 44px -10px rgba(46,91,255,0.45)"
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
