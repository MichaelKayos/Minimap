import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import appConfig from '../../electron.vite.config'

export default defineConfig({
  ...appConfig,
  // Farben einer Zelle zeigt xterm.js mit WebGL nur im Canvas: Der Test fragt das Terminal selbst.
  renderer: { ...appConfig.renderer, define: { __MINIMAP_E2E__: 'true' } },
  main: {
    resolve: {
      alias: [{ find: /^(?:\.\.?\/)+adapters\/platform$/, replacement: resolve(import.meta.dirname, 'platform.ts') }]
    },
    build: {
      rollupOptions: { input: { index: resolve(import.meta.dirname, 'main.ts') } }
    }
  }
})
