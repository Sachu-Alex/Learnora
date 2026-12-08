import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

const c = (n: string) => `rgb(var(--${n}) / <alpha-value>)`;
const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: c("bg"), surface: c("surface"), muted: c("muted"), border: c("border"),
        fg: c("fg"), subtle: c("subtle"), accent: c("accent"), "accent-fg": c("accent-fg"),
        blue: c("blue"), warn: c("warn"), danger: c("danger"), hover: c("hover"),
      },
      fontFamily: {
        sans: ["var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"],
        serif: ["var(--font-newsreader)", "ui-serif", "Georgia", "serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      borderRadius: { sm: "3px", DEFAULT: "5px", md: "6px", lg: "8px" },
      fontSize: { xs: ["12px", "16px"], sm: ["13.5px", "20px"], base: ["15px", "24px"] },
      keyframes: { fade: { from: { opacity: "0" }, to: { opacity: "1" } } },
      animation: { fade: "fade .15s ease-out" },
    },
  },
  plugins: [animate],
};
export default config;
