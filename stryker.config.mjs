// Mutationstests mit Stryker (testing/103): von Hand (`npm run test:mutation`) und nachts in der CI (testarchitektur/106,
// scripts/nachtlauf/mutation.mjs), nicht in `check` und nicht im Pull Request, ohne Schwelle, die blockiert. Der Bericht zeigt, welche Änderungen am Code kein Test bemerkt; abgebaut wird
// nach und nach. Ein Lauf über alles dauert lange, darum meist eingegrenzt:
// `npm run test:mutation -- --mutate "src/shared/workflow/**/*.ts"`. scripts/quality/mutation.mjs gibt Stryker dazu die
// eigenen Tests der Dateien. `related` ist aus: Allein wählte es für eine Datei in src/shared fast die ganze Suite, und es ließ
// den Test einer Datei nur mit Typen weg; ohne Test bricht Stryker ab.
export default {
  testRunner: 'vitest',
  vitest: { configFile: 'vitest.mutation.config.ts', related: false },
  checkers: [],
  mutate: ['src/**/*.ts', '!src/**/*.d.ts', '!src/shared/i18n/**'],
  // 7 GB Speicher: zwei Läufe nebeneinander.
  concurrency: 2,
  reporters: ['clear-text', 'progress', 'html'],
  htmlReporter: { fileName: 'reports/mutation/index.html' },
  tempDirName: '.stryker-tmp',
  ignorePatterns: [
    '/.claude',
    '/out',
    '/out-e2e',
    '/out-e2e-real',
    '/out-e2e-impact',
    '/artifacts',
    '/coverage',
    '/reports',
    '/dist',
    '/.vitest',
    '/.stryker-tmp',
    '/.tsbuildinfo',
    '/.fallow'
  ],
  thresholds: { high: 80, low: 60, break: null },
  incremental: true,
  incrementalFile: 'reports/mutation/stryker-incremental.json'
}
