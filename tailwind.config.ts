import type { Config } from 'tailwindcss'

const withAlpha = (variable: string) => `rgb(var(${variable}) / <alpha-value>)`

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        canvas: withAlpha('--bg-canvas'),
        surface: withAlpha('--bg-surface'),
        'surface-2': withAlpha('--bg-surface-2'),
        hover: withAlpha('--bg-hover'),
        active: withAlpha('--bg-active'),
        line: withAlpha('--border-subtle'),
        'line-strong': withAlpha('--border-strong'),
        ink: withAlpha('--text-primary'),
        'ink-2': withAlpha('--text-secondary'),
        'ink-3': withAlpha('--text-muted'),
        accent: withAlpha('--accent'),
        'accent-strong': withAlpha('--accent-strong'),
        'accent-soft': withAlpha('--accent-soft'),
        success: withAlpha('--status-success'),
        warning: withAlpha('--status-warning'),
        danger: withAlpha('--status-danger'),
        running: withAlpha('--status-running'),
      },
      fontFamily: {
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'PingFang SC',
          'Microsoft YaHei',
          'sans-serif',
        ],
        mono: [
          'JetBrains Mono',
          'Cascadia Code',
          'SFMono-Regular',
          'Consolas',
          'Menlo',
          'monospace',
        ],
      },
      fontSize: {
        '2xs': ['11px', '15px'],
        xs: ['11px', '16px'],
        sm: ['12px', '18px'],
        base: ['13px', '20px'],
        md: ['14px', '20px'],
        lg: ['16px', '24px'],
        xl: ['18px', '26px'],
        '2xl': ['22px', '30px'],
      },
      borderRadius: {
        panel: '8px',
      },
      boxShadow: {
        panel: 'var(--shadow-panel)',
        popover: 'var(--shadow-popover)',
      },
      spacing: {
        4.5: '18px',
      },
    },
  },
  plugins: [],
} satisfies Config
