import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import type { Plugin } from 'vite'
import appConfig from '../../../electron.vite.config'

/** Der Prebuild des Job-Objekts (terminal/25), relativ zum Ordner der App. */
const JOB_OBJECT = join('native', 'job-object', 'prebuilds', 'win32-x64', 'job_object.node')

/**
 * Die E2E-App startet mit `out-e2e/main/index.js`, ihr Ordner (`app.getAppPath()`)
 * ist also `out-e2e/main`. Dorthin kommt der Prebuild des Job-Objekts, sonst fehlt
 * er unter Windows, und jedes Programm in einer Shell gälte als laufend (terminal/49).
 */
export function jobObjectPlugin(): Plugin {
  return {
    name: 'minimap-e2e-job-object',
    writeBundle(options) {
      const source = resolve(import.meta.dirname, '../../..', JOB_OBJECT)
      if (!options.dir || !existsSync(source)) return
      const target = join(options.dir, JOB_OBJECT)
      mkdirSync(dirname(target), { recursive: true })
      copyFileSync(source, target)
    }
  }
}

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
    plugins: [jobObjectPlugin()],
    build: {
      rollupOptions: { input: { index: resolve(import.meta.dirname, 'main.ts') } }
    }
  }
})
