import vue from '@vitejs/plugin-vue'
import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  // Einige Tests rendern Komponenten ohne DOM auf dem Server (`vue/server-renderer`), siehe
  // src/renderer/src/components/render.testutil.ts.
  plugins: [vue()],
  test: {
    // Worktrees anderer Sessions liegen im Projektordner und haben eigene Tests.
    exclude: [...configDefaults.exclude, '.claude/worktrees/**'],
    // Am Ende: welche Tests übersprungen wurden und warum.
    reporters: ['default', './tests/skipped-reporter.ts'],
    // Gemessene Abdeckung für die CRAP-Werte von fallow (codebase-quality/13). Nur `npm test` schaltet
    // sie ein (--coverage), damit ein direkter `vitest run <datei>` die Datei nicht mit Teilwerten
    // überschreibt (`npm test -- <datei>` tut es).
    // scripts/quality.mjs gibt coverage/coverage-final.json an fallow weiter. Nur das Istanbul-JSON,
    // keine Text- oder HTML-Tabelle: Sie wäre lang und hier kein Ziel.
    coverage: {
      provider: 'v8',
      reporter: ['json'],
      reportsDirectory: 'coverage',
      // Auch Dateien, die kein Test lädt; sie zählen dann als ungetestet statt geschätzt. Mit .vue:
      // Das Vue-Plugin oben übersetzt die Komponenten, und die SSR-Tests (render.testutil.ts) laden
      // viele davon. Sie erreichen nur den Weg bis vor onMounted; Handler und Logik nach dem
      // Einhängen bleiben bei 0 %, bis Tests sie aufrufen.
      include: ['src/**/*.ts', 'src/**/*.vue', 'scripts/**/*.mjs']
    }
  }
})
