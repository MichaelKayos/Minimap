// Mutationstests mit Stryker (codebase-quality/86): nur von Hand (`npm run test:mutation`), nicht in `check` und nicht in
// der CI, und ohne Schwelle, die blockiert. Der Bericht zeigt, welche Änderungen am Code kein Test bemerkt; abgebaut wird
// nach und nach. Ein Lauf über alles dauert lange, darum meist eingegrenzt:
// `npm run test:mutation -- --mutate "src/shared/workflow/**/*.ts"`.
/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  testRunner: 'vitest',
  vitest: { configFile: 'vitest.mutation.config.ts', related: true },
  checkers: [],
  mutate: ['src/**/*.ts', '!src/**/*.d.ts', '!src/shared/i18n/**'],
  // 7 GB Speicher: zwei Läufe nebeneinander.
  concurrency: 2,
  reporters: ['clear-text', 'progress', 'html'],
  htmlReporter: { fileName: 'reports/mutation/index.html' },
  tempDirName: '.stryker-tmp',
  ignorePatterns: [
    '/.claude',
    '/.scratch',
    '/out',
    '/out-e2e',
    '/out-e2e-real',
    '/release',
    '/artifacts',
    '/coverage',
    '/reports',
    '/dist'
  ],
  thresholds: { high: 80, low: 60, break: null },
  incremental: true,
  incrementalFile: 'reports/mutation/stryker-incremental.json'
}
