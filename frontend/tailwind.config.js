/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        taste: {
          bg: '#0A0F1D',       // Primary page ground (Deep Midnight Slate)
          surface: '#151E34',  // Elevated Card/Panel surface
          surfaceAlt: '#1E293B',// Secondary elevated surface
          border: '#334155',   // Hairline border
          borderHover: '#0EA5E9',
          ink: '#F8FAFC',      // Primary text (High contrast white-slate)
          muted: '#94A3B8',    // Secondary text / labels
          cyan: '#22D3EE',     // Electric Cyan accent
          sky: '#38BDF8',      // Sky Blue accent
          primary: '#0EA5E9',  // Vibrant primary blue
          deep: '#0369A1',     // Deep accent blue
        },
      },
      keyframes: {
        jiggle: {
          '0%, 100%': { transform: 'rotate(0deg) translate3d(0, 0, 0)' },
          '65%': { transform: 'rotate(0deg) translate3d(0, 0, 0)' },
          '70%': { transform: 'rotate(-1.5deg) translate3d(-2px, 0, 0)' },
          '75%': { transform: 'rotate(1.5deg) translate3d(2px, 0, 0)' },
          '80%': { transform: 'rotate(-1deg) translate3d(-1.5px, 0, 0)' },
          '85%': { transform: 'rotate(1deg) translate3d(1.5px, 0, 0)' },
          '90%': { transform: 'rotate(-0.5deg) translate3d(-1px, 0, 0)' },
          '95%': { transform: 'rotate(0.5deg) translate3d(1px, 0, 0)' },
        },
        'float-1': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-7px)' },
        },
        'float-2': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        'float-3': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        'float-4': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-9px)' },
        },
        glow: {
          '0%, 100%': { opacity: '0.3', transform: 'scale(1)' },
          '50%': { opacity: '0.65', transform: 'scale(1.08)' },
        },
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        fadeOut: {
          '0%': { opacity: '1', transform: 'translateY(0)' },
          '100%': { opacity: '0', transform: 'translateY(4px)' },
        },
      },
      animation: {
        jiggle: 'jiggle 4s ease-in-out infinite',
        'float-1': 'float-1 4.5s ease-in-out infinite',
        'float-2': 'float-2 5.3s ease-in-out infinite 0.7s',
        'float-3': 'float-3 5.9s ease-in-out infinite 1.4s',
        'float-4': 'float-4 4.8s ease-in-out infinite 2.1s',
        glow: 'glow 6s ease-in-out infinite',
        fadeIn: 'fadeIn 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        fadeOut: 'fadeOut 0.15s ease-in forwards',
      },
    },
  },
  plugins: [],
}
