import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import appConfig from '../../../electron.vite.config'

/** Für beide E2E-Builds: Der Hauptprozess prüft, was er schickt. */
export const e2eMainDefine = { 'import.meta.env.MINIMAP_CHECK_OUTGOING': JSON.stringify('log') }

export default defineConfig({
  ...appConfig,
  // Farben einer Zelle zeigt xterm.js mit WebGL nur im Canvas: Der Test fragt das Terminal selbst.
  renderer: { ...appConfig.renderer, define: { __MINIMAP_E2E__: 'true' } },
  main: {
    // Was der Hauptprozess schickt, prüft er gegen den Vertrag und protokolliert Abweichungen
    // (src/main/page/outgoing.ts); tests/e2e/run.mjs lässt die Stufe dann scheitern (technik/171).
    define: e2eMainDefine,
    build: {
      rollupOptions: { input: { index: resolve(import.meta.dirname, 'main.ts') } }
    }
  }
})
