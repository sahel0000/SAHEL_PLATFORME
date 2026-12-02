/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: 'rgb(var(--brand) / <alpha-value>)', dark: 'rgb(var(--brand-dark) / <alpha-value>)', light: 'rgb(var(--brand-light) / <alpha-value>)' },
        surface: '#F8F9FB', ink: '#202124', muted: '#777777',
      },
      fontFamily: { sans: ['Cairo', 'system-ui', 'sans-serif'] },
      keyframes: {
        'fade-up': { '0%': { opacity: '0', transform: 'translateY(16px)' }, '100%': { opacity: '1', transform: 'none' } },
        'fade-in': { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        'scale-in': { '0%': { opacity: '0', transform: 'scale(.92)' }, '100%': { opacity: '1', transform: 'none' } },
        'slide-up': { '0%': { opacity: '0', transform: 'translateY(100%)' }, '100%': { opacity: '1', transform: 'none' } },
        'ping-soft': { '0%': { transform: 'scale(1)', opacity: '.6' }, '100%': { transform: 'scale(1.8)', opacity: '0' } },
        confetti: { '0%': { transform: 'translateY(-10vh) rotate(0)', opacity: '1' }, '100%': { transform: 'translateY(100vh) rotate(720deg)', opacity: '0' } },
        sweep: { '0%': { transform: 'translateX(-120%) skewX(-20deg)' }, '100%': { transform: 'translateX(220%) skewX(-20deg)' } },
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-12px)' } },
        shimmer: { '0%': { backgroundPosition: '-200% 0' }, '100%': { backgroundPosition: '200% 0' } },
        pop: { '0%': { transform: 'scale(1)' }, '50%': { transform: 'scale(1.25)' }, '100%': { transform: 'scale(1)' } },
      },
      animation: {
        'fade-up': 'fade-up .5s cubic-bezier(.2,.7,.2,1) both', 'fade-in': 'fade-in .35s ease both', 'scale-in': 'scale-in .25s ease both',
        float: 'float 6s ease-in-out infinite', 'float-slow': 'float 9s ease-in-out infinite', pop: 'pop .3s ease', 'slide-up': 'slide-up .35s cubic-bezier(.2,.7,.2,1) both', 'ping-soft': 'ping-soft 1.6s ease-out infinite', confetti: 'confetti 3.2s linear forwards',
      },
      boxShadow: { card: '0 2px 14px rgba(32,33,36,.08)', glow: '0 10px 30px rgb(var(--brand) / .38)', soft: '0 4px 24px rgba(32,33,36,.07)' },
    },
  },
  plugins: [],
};
