import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  appType: 'mpa',
  publicDir: false,
  define: { __PRIVATE__: 'false' },
  server: { host: '127.0.0.1' },
})
