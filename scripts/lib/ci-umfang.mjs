// Umfang eines Pull Requests für die CI (infrastructure/23). Reine Doku braucht nur die Schnellprüfung; geänderte
// Abhängigkeiten brauchen zusätzlich Node 26. Im Zweifel gilt alles als Code.
//
// Doku: docs/, .scratch/, .claude/ und Markdown im Wurzelordner. Nicht Doku: .github/ (ci-workflows.test.ts liest die
// Workflows), Markdown unter fixtures/ oder src/ (Testdaten) und die Quellen eines Vue-Clickdummys unter
// .scratch/<bereich>/prototype/ (.ts, .vue): Die CI baut den Piloten der Clickdummy-Werkbank (user-interface/17). scripts/lib/eslint-e2e.mjs liest nur die Namen der
// Bereiche unter .scratch/; ein neuer Bereich ändert keine Regel, bis ein E2E-Test ihn nennt, und das ist Code.

const DOCS = [/^docs\//, /^\.scratch\//, /^\.claude\//, /^[^/]+\.md$/]
const CLICKDUMMY_SOURCES = /^\.scratch\/[^/]+\/prototype\/.+\.(ts|vue)$/
const DEPENDENCIES = new Set(['package.json', 'package-lock.json', '.nvmrc'])

/** Was ein Pull Request mit diesen Dateien prüfen muss. Eine leere Liste prüft alles. */
export function ciScope(files) {
  if (files.length === 0) return { code: true, dependencies: true }
  return {
    code: files.some((file) => CLICKDUMMY_SOURCES.test(file) || !DOCS.some((pattern) => pattern.test(file))),
    dependencies: files.some((file) => DEPENDENCIES.has(file))
  }
}

/** Die Zeilen für GITHUB_OUTPUT aus der Dateiliste, eine Datei je Zeile. */
export function scopeOutput(text) {
  const files = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  const { code, dependencies } = ciScope(files)
  return `code=${code}\nabhaengigkeiten=${dependencies}\n`
}

// Probe „Entfernen“ (erweiterungen/22): Sie bricht durch Änderungen an allem, was die drei Typprüfungen lesen, an der
// Liste der eigenen Dateien, an ihrem Skript, an den tsconfigs, an Abhängigkeiten und am Workflow selbst.
const PROBE = [
  /^src\//,
  /^tests\//,
  /^packages\/extension-api\//,
  /^scripts\/clickdummy\//,
  /^scripts\/quality\/plugin-removal\./,
  /^scripts\/lib\/plugin-removal/,
  /^scripts\/lib\/parallel-steps\./,
  /^tsconfig[^/]*\.json$/,
  /^(electron\.vite\.config|vite\.config\.web)\.ts$/,
  /^\.github\/workflows\/checks\.yml$/,
  CLICKDUMMY_SOURCES
]

/** Muss die Probe „Entfernen“ für diese Dateien laufen? Eine leere Liste: ja. */
export function probeScope(files) {
  return files.length === 0 || files.some((file) => DEPENDENCIES.has(file) || PROBE.some((rule) => rule.test(file)))
}

/** Die Zeile `probe=…` für GITHUB_OUTPUT aus der Dateiliste, eine Datei je Zeile. */
export function probeOutput(text) {
  const files = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  return `probe=${probeScope(files)}\n`
}
