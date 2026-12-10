/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: 'var(--au-teal-primary)',
          hover: 'var(--au-teal-hover)',
          secondary: 'var(--au-teal-secondary)',
          light: 'var(--au-teal-light)',
        },
        canvas: 'var(--au-bg)',
        surface: 'var(--au-surface)',
        ink: {
          primary: 'var(--au-text-primary)',
          secondary: 'var(--au-text-secondary)',
        },
        line: 'var(--au-border)',
        status: {
          success: 'var(--au-success)',
          error: 'var(--au-error)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
};
