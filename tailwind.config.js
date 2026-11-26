import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/web/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#050A18',
          900: '#0A0F24',
          850: '#101836',
          800: '#17224A',
        },
        amber: {
          glow: '#FACC15',
        },
      },
    },
  },
  plugins: [],
} satisfies Config;
