import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import appConfig from '../../electron.vite.config'

export default defineConfig({
  ...appConfig,
  main: {
    resolve: {
      alias: [{ find: /^\.\.?\/platform$/, replacement: resolve(import.meta.dirname, 'platform.ts') }]
    },
    build: {
      rollupOptions: { input: { index: resolve(import.meta.dirname, 'main.ts') } }
    }
  }
})
