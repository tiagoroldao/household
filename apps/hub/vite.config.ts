import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import adonisjs from '@adonisjs/vite/client'

export default defineConfig({
  // Tests boot Vite too: with their own cache, or a test run re-optimizes
  // dependencies under a running dev server, whose pages then stop loading
  cacheDir: process.env.NODE_ENV === 'test' ? 'node_modules/.vite-test' : 'node_modules/.vite',

  plugins: [
    vue(),
    tailwindcss(),
    adonisjs({ entryPoints: ['inertia/app.ts'], reload: ['resources/views/**/*.edge'] }),
  ],

  resolve: {
    alias: {
      '~/': `${import.meta.dirname}/inertia/`,
      '@generated': `${import.meta.dirname}/.adonisjs/client/`,
      '@shared/': `${import.meta.dirname}/shared/`,
    },
  },

  server: {
    // The dev server answers on APP_URL's host too (a tunnel: npm run tunnel)
    allowedHosts: process.env.APP_URL ? [new URL(process.env.APP_URL).hostname] : [],
    // Never cached by a CDN in front of the tunnel: Cloudflare caches by extension
    // and would serve a stylesheet where a module imports the same URL as JS
    headers: { 'Cache-Control': 'private, no-cache' },
    watch: {
      ignored: ['**/storage/**', '**/tmp/**'],
    },
  },
})
