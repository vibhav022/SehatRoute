/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#FAF9F6',
        surface: '#FFFFFF',
        ink: '#0F172A',
        muted: '#475569',
        teal: {
          50: '#F0FDFA',
          100: '#CCFBF1',
          600: '#0D9488',
          700: '#0F766E',
          800: '#115E59',
        },
        // Scoped Dark Healthcare Tokens (Public Homepage Reference)
        showcase: {
          bg: '#07110B',
          bgDeep: '#050D08',
          bgSecondary: '#101A12',
          card: '#15231A',
          cardElevated: '#1A2B20',
          accent: '#D5F64A',
          accentSecondary: '#79ED68',
          accentSoft: 'rgba(213, 246, 74, 0.14)',
          emeraldGlow: 'rgba(121, 237, 104, 0.18)',
          textPrimary: '#F5F5ED',
          textSecondary: '#A3ACA5',
          textMuted: '#7F8C82',
          border: '#344735',
          borderStrong: '#708A38',
        },
        // Scoped Phase 3 Patient Portal Tokens (Muted Forest Green)
        portal: {
          bg: '#0B140E',
          sidebar: '#0D1911',
          content: '#0F1B13',
          card: '#15231A',
          cardElevated: '#1A2B20',
          surface: '#203B28',
          lime: '#B9D66B',
          green: '#8FBF78',
          textPrimary: '#F0F3EB',
          textSecondary: '#A7B0A5',
          textMuted: '#7E8B80',
          border: '#304232',
        },
        // Scoped Phase 4 Admin Portal Tokens (Enterprise Forest Green)
        admin: {
          bg: '#0B130E',
          sidebar: '#101A13',
          secondary: '#121E16',
          card: '#162119',
          elevated: '#1A281D',
          lime: '#AFCB76',
          green: '#8FB28A',
          textPrimary: '#E9EFE8',
          textSecondary: '#9BA99C',
          textMuted: '#7C897D',
          border: '#2B3A2E',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Noto Sans Devanagari', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'showcase-glow': '0 0 42px -10px rgba(213, 246, 74, 0.28)',
        'showcase-card': '0 20px 50px -20px rgba(0, 0, 0, 0.72)',
        glow: '0 0 42px -10px rgba(213, 246, 74, 0.28)',
        glass: '0 20px 50px -20px rgba(0, 0, 0, 0.72)',
      },
    },
  },
  plugins: [],
};
