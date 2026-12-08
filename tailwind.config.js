const colors = require('tailwindcss/colors')

module.exports = {
  content: ['./app/**/*.tsx'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        gray: colors.zinc,
        primary: colors.sky,
      },
    },
  },
  plugins: [
    require('@danielfgray/tw-heropatterns'),
    require('@tailwindcss/aspect-ratio'),
    require('@tailwindcss/forms'),
    require('@tailwindcss/line-clamp'),
    require('@tailwindcss/typography'),
  ],
}
