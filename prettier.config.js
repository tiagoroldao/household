import adonis from '@adonisjs/prettier-config'

/**
 * AdonisJS's style, plus Tailwind class order. ESLint runs Prettier, so
 * `npm run lint` fails on unordered classes; `npm run format` fixes them.
 * The Tailwind plugin must come last.
 */
export default {
  ...adonis,
  plugins: [...(adonis.plugins ?? []), 'prettier-plugin-tailwindcss'],
  tailwindStylesheet: './inertia/css/app.css',
  tailwindFunctions: ['cn', 'cva'],
}
