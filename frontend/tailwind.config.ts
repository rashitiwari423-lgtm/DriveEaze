import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          purple: '#49365F',
          'purple-dark': '#382747',
          'purple-soft': '#705987',
          'purple-tint': '#F3EFF7',
          gold: '#E8B94F',
          'gold-hover': '#DDA937',
          'gold-soft': '#F8EBC7',
          cream: '#FAF7ED',
          'cream-soft': '#FDFBF4',
          surface: '#FFFFFF',
        },
        ink: {
          primary: '#29242F',
          secondary: '#77717B',
          muted: '#99929E',
        },
        line: {
          DEFAULT: '#EAE5DC',
          strong: '#DDD5C7',
        },
        status: {
          success: '#3D9877',
          'success-bg': '#EAF5F0',
          warning: '#E7A943',
          'warning-bg': '#FCF4E2',
          danger: '#D66B65',
          'danger-bg': '#FBECEB',
          info: '#5D91B7',
          'info-bg': '#ECF3F8',
        },
      },
      fontFamily: {
        display: ['Manrope', 'Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        card: '16px',
        panel: '12px',
        control: '10px',
        pill: '9999px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(41, 36, 47, 0.04), 0 6px 16px -6px rgba(56, 39, 71, 0.06)',
        elevated: '0 8px 24px -6px rgba(56, 39, 71, 0.14), 0 2px 6px rgba(41, 36, 47, 0.04)',
        sidebar: '4px 0 24px -8px rgba(41, 36, 47, 0.18)',
      },
    },
  },
  plugins: [],
};

export default config;
