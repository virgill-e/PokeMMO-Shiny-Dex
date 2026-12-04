import type { Config } from 'tailwindcss'

// "Shiny hunter" theme: a night-sky navy scale replaces Tailwind's neutral
// greys for surfaces and text, with amber kept as the gold accent.
// Text shades 100-500 all meet WCAG AA (4.5:1) on night-900 surfaces.
export default {
  theme: {
    extend: {
      colors: {
        night: {
          50: '#f5f7fc',
          100: '#e7ebf7',
          200: '#cfd6ec',
          300: '#b0bbdc',
          400: '#8f9cc6',
          500: '#7785b0',
          600: '#4c5a86',
          700: '#323e66',
          800: '#1f2846',
          900: '#141b34',
          950: '#0b1024',
        },
      },
      fontFamily: {
        // Rounded system face (SF Pro Rounded on Apple devices), no web font
        // download; other platforms fall back to their default UI font.
        display: ['ui-rounded', '"SF Pro Rounded"', 'system-ui', 'sans-serif'],
      },
    },
  },
} satisfies Partial<Config>
