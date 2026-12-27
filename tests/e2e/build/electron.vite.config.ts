import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import appConfig, { mainInputs } from '../../../electron.vite.config'

/** Für beide E2E-Builds: Der Hauptprozess prüft, was er schickt. */
export const e2eMainDefine = {
  'import.meta.env.MINIMAP_CHECK_OUTGOING': JSON.stringify('log'),
  // Schaltet Testnähte im Hauptprozess frei: ConPTY-Ausblendung (win32/process.ts) und
  // ignoreSystemCrashHandler für Crashpad (diagnostics.ts), damit Absturztests lokal keinen OS-Dialog öffnen.
  'import.meta.env.MINIMAP_E2E_SEAMS': JSON.stringify('on')
}

/**
 * Für die Messung, welche Quelldateien jede Spec-Datei ausführt (`node scripts/measure/e2e-impact.mjs`, testarchitektur/71): Nur dieser
 * Bau bekommt Sourcemaps, damit die Coverage des gebündelten Codes auf `src/` zurückführt.
 */
const sourcemap = process.env['MINIMAP_E2E_IMPACT'] === '1'

export default defineConfig({
  ...appConfig,
  // Der Test fragt die Zellfarben direkt am Terminal ab.
  renderer: {
    ...appConfig.renderer,
    define: { __MINIMAP_E2E__: 'true' },
    build: { ...appConfig.renderer?.build, sourcemap }
  },
  main: {
    // Was der Hauptprozess schickt, prüft er gegen den Vertrag und protokolliert Abweichungen
    // (src/main/page/outgoing.ts); tests/e2e/run.mjs lässt die Stufe dann scheitern (testing/29).
    define: e2eMainDefine,
    build: {
      sourcemap,
      rollupOptions: {
        input: {
          index: resolve(import.meta.dirname, 'main.ts'),
          ...mainInputs(resolve(import.meta.dirname, '../../..'))
        }
      }
    }
  }
})
