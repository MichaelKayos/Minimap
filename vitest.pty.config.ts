import { defineConfig } from 'vitest/config'
import { resolveAlias } from './vitest.config'

// Die Konformitätssuite gegen echte PTYs (testing/13): `npm run test:pty`.
// Nicht Teil von `npm test` und `npm run check`; die Dateien heißen `*.pty.test.ts`,
// und vitest.config.ts nimmt sie aus dem Projekt `node`.
export default defineConfig({
  // Dieselben Aliase wie vitest.config.ts (quality/35).
  resolve: resolveAlias,
  test: {
    name: 'pty',
    allowOnly: false,
    environment: 'node',
    include: ['tests/unit/main/**/*.pty.test.ts'],
    exclude: ['.claude/worktrees/**', '**/node_modules/**'],
    // Echte Prozesse: nacheinander, damit die Last die Zeiten nicht verfälscht.
    fileParallelism: false,
    reporters: ['default', './tests/skipped-reporter.ts']
  }
})
