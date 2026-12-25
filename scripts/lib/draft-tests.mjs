// Welche Unit-Tests ein Entwurf in der CI fährt (testarchitektur/99): die von der Änderung gegen die Basis betroffenen. `vitest
// --changed` folgt den Importen. Was kein Modul ist (CSS, JSON, Fixtures) oder ein Test als Programm startet
// (scripts/), findet es nicht; dafür zählen die Tests, deren Text die Datei nennt, und für Doku,
// Skills, Tickets und Workflows die Tests aus doc-readers.mjs. Einen Test, der Quelltext unter src/ als Text liest,
// findet nichts davon: Er läuft im bereiten Pull Request, wie die Regeltests außer den sechs aus check:push.
import { join } from 'node:path'
import { RULE_TESTS } from './check-push.mjs'
import { docReaders, namedReaders } from './doc-readers.mjs'
import { FAST_PROJECTS } from './parallel-steps.mjs'

/**
 * Abhängigkeiten und Testkonfiguration: Sie ändern jeden Test. Bei jeder package.json und jeder Vite- oder
 * Vitest-Konfiguration fährt `vitest --changed` von sich aus alles (`forceRerunTriggers`), auch in Unterordnern.
 */
const EVERY_TEST = [
  /(^|\/)package\.json$/,
  /(^|\/)(vitest|vite)\.config\.[^/]+$/,
  /^package-lock\.json$/,
  /^\.(nvmrc|npmrc)$/,
  /^tsconfig[^/]*\.json$/,
  /^tests\/skipped-reporter\.ts$/,
  // Die Setups und was sie laden; sie stehen nicht im Modulgraph der Testdateien.
  /^tests\/unit\/(setup-[^/]+|dom-reset|garbage-collector|api-module|fake-api)\.ts$/
]

/** Über Importe erreichbar, also Sache von `vitest --changed`. */
const MODULE = /^(src|tests|packages|\.scratch)\/.+\.([cm]?[jt]s|vue)$/
/** Doku und Workflows: Sache von `docReaders`. */
const DOCS = /^(docs|\.claude|\.scratch|\.minimap|\.github)\/|^[^/]+\.md$/

/** Ab so vielen geänderten Modulen lohnt ein zweiter Runner. */
const MANY_MODULES = 100

/** Laufen alle Unit-Tests? Auch bei leerer Liste: Dann ist der Umfang unbekannt. */
const runsEveryTest = (files) =>
  files.length === 0 || files.some((file) => EVERY_TEST.some((pattern) => pattern.test(file)))

/**
 * In wie vielen Teilen die Unit-Tests eines Entwurfs laufen: zwei, wenn alle oder die meisten betroffen sind (`src/shared`
 * wählt fast die ganze Suite), sonst einer.
 */
export function draftTestParts(files) {
  const many =
    files.some((file) => file.startsWith('src/shared/')) ||
    files.filter((file) => MODULE.test(file)).length > MANY_MODULES
  return runsEveryTest(files) || many ? 2 : 1
}

/** Die Zeile `unit_teile=…` für GITHUB_OUTPUT aus der Dateiliste, eine Datei je Zeile. */
export function draftTestOutput(text) {
  const files = text.split(/\r?\n/).filter(Boolean)
  return `unit_teile=${JSON.stringify(Array.from({ length: draftTestParts(files) }, (_, index) => index + 1))}\n`
}

/**
 * Die Vitest-Aufrufe eines Teils (`part`, etwa `1/2`) für die geänderten Dateien `files`, verglichen mit `base`.
 * `sources`: Pfad und Text der Dateien unter tests/. Die Regeltests und die Tests, die eine Datei als Daten lesen,
 * laufen einmal, im ersten Teil.
 */
export function draftTestSteps(node, root, { files, sources, base, part }) {
  const every = runsEveryTest(files)
  const step = (name, args) => ({
    name,
    file: node,
    args: [join(root, 'node_modules', 'vitest', 'vitest.mjs'), 'run', '--passWithNoTests', ...args]
  })
  const projects = FAST_PROJECTS.flatMap((name) => ['--project', name])
  const main = step(every ? 'Alle Unit-Tests' : 'Betroffene Unit-Tests', [
    ...(every ? [] : ['--changed', base]),
    `--shard=${part}`,
    ...projects
  ])
  if (!part.startsWith('1/')) return [main]
  const others = files.filter((file) => !MODULE.test(file) && !DOCS.test(file))
  const readers = every ? [] : [...new Set([...docReaders(files, sources), ...namedReaders(others, sources)])].sort()
  return [
    main,
    ...(readers.length > 0 ? [step('Tests, die geänderte Dateien als Daten lesen', [...readers, ...projects])] : []),
    step('Regeltests', ['--project', 'lint', ...RULE_TESTS])
  ]
}
