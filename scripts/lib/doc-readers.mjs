// Unit-Tests, die Dateien des Repositorys lesen, die kein Modul sind (infrastructure/38): Skills, Doku, Tickets, Abläufe unter
// .minimap/ und Workflows der CI. `vitest --changed` folgt nur Importen und wählt sie nicht. Statt einer Liste, die
// veraltet, entscheidet der Text der Testdatei: Sie nennt den Wurzelordner des Repositorys oder liest über einen
// relativen Pfad, und sie nennt den Ordner der geänderten Datei. Das trifft auch Tests, die denselben Ordner nur in
// einer Wegwerf-Umgebung anlegen; ein Test zu viel kostet Sekunden, einer zu wenig bleibt bis zur CI unbemerkt.
import { readFileSync } from 'node:fs'
import { join, posix } from 'node:path'

/** Ordner, deren Dateien Tests als Daten lesen; dazu Markdown im Wurzelordner. */
const AREA = /^(?:(docs|\.claude|\.scratch|\.minimap|\.github)\/|([^/]+\.md)$)/

/** Der Wurzelordner des Repositorys, oder ein Lesen über einen relativen Pfad (`join('.claude', …)`, `readFile('docs/…`). */
const REPO_ROOT =
  /process\.cwd\(\)|import\.meta\.(?:url|dirname|filename)|__dirname|\b(?:join|resolve|readFile|readFileSync|readdir|readdirSync)\(\s*['"`](?:docs|\.claude|\.scratch|\.minimap|\.github|[^/'"`]+\.md)\b/

const TEST = /\.test\.ts$/
// Läuft in keinem der Projekte von check:fast.
const OTHER_RUN = /\.pty\.test\.ts$|^tests\/lint\//

/** Die Bereiche der geänderten Dateien: der Ordner in der Wurzel oder der Name einer Markdown-Datei dort. */
function areasOf(files) {
  return new Set(files.map((file) => AREA.exec(file)).flatMap((match) => (match ? [match[1] ?? match[2]] : [])))
}

/** Nennt der Text den Bereich als Pfadteil in einem String (`'docs'`, `/docs/`)? */
function names(text, area) {
  return new RegExp(`['"\`/]${area.replaceAll(/[$()*+.?[\\\]^{|}]/g, '\\$&')}['"\`/]`).test(text)
}

/** Die Dateien, die `path` importiert, als Pfade ohne Endung. */
function importsOf({ path, text }) {
  return [...text.matchAll(/from '(\.[^']+|@tests\/[^']+)'/g)].map(([, target]) =>
    target.startsWith('@tests/') ? target.slice(1) : posix.join(posix.dirname(path), target)
  )
}

/**
 * Die Testdateien, die eine der geänderten Dateien `files` lesen können. `sources`: Pfad und Text der Dateien unter
 * tests/. Liest eine Testhilfe sie, zählen die Tests, die diese Hilfe importieren, auch über weitere Hilfen.
 */
export function docReaders(files, sources) {
  const areas = [...areasOf(files)]
  if (areas.length === 0) return []
  return withImporters(
    sources.filter(({ text }) => readsAreas(text, areas)),
    sources
  )
}

const readsAreas = (text, areas) => REPO_ROOT.test(text) && areas.some((area) => names(text, area))

/** Woran ein Test eine Datei nennt: am Dateinamen, bei Fixtures auch an jedem Ordner, denn Tests lesen sie ordnerweise. */
const namesOf = (file) => (file.startsWith('fixtures/') ? file.split('/').slice(1) : [posix.basename(file)])

/**
 * Die Testdateien, deren Text eine der Dateien `files` nennt: für Dateien, die kein Modul sind (CSS, JSON, Fixtures) oder
 * die ein Test als Programm startet (testarchitektur/99). Ordner zählen nur bei Fixtures: `components` nennen über 900
 * Testdateien.
 */
export function namedReaders(files, sources) {
  const parts = [...new Set(files.flatMap(namesOf))]
  if (parts.length === 0) return []
  return withImporters(
    sources.filter(({ text }) => parts.some((part) => names(text, part))),
    sources
  )
}

/** Die Testdateien unter `readers` und alle, die eine Testhilfe darunter importieren, auch über weitere Hilfen. */
function withImporters(readers, sources) {
  return importersOf(readers, sources).filter((path) => TEST.test(path) && !OTHER_RUN.test(path))
}

/** Die Dateien unter `readers` und alle, die sie mittelbar importieren, sortiert. */
function importersOf(readers, sources) {
  const found = new Set(readers.map(({ path }) => path))
  const imports = sources.map((source) => ({ path: source.path, targets: importsOf(source) }))
  // Die Menge wächst, während die Schleife läuft; ein Set besucht auch, was dabei hinzukommt.
  for (const reader of found) {
    const module = reader.replace(/\.ts$/, '')
    for (const { path, targets } of imports) if (targets.includes(module)) found.add(path)
  }
  return [...found].sort()
}

/**
 * Pfad und Text aller TypeScript-Dateien unter tests/ im Ordner `root`, auch der unversionierten; null, wenn git sie nicht
 * nennt.
 */
export function testSources(git, root) {
  const { status, stdout } = git(['ls-files', '--cached', '--others', '--exclude-standard', '--', 'tests/*.ts'])
  if (status !== 0) return null
  return stdout
    .split(/\r?\n/)
    .filter(Boolean)
    .flatMap((path) => {
      try {
        return [{ path, text: readFileSync(join(root, path), 'utf8') }]
      } catch {
        // Im Arbeitsbaum gelöscht: Es gibt keinen Test zu starten.
        return []
      }
    })
}

/** Die Regeltests, die Doku lesen: Sie laufen in einem eigenen Projekt, darum hier genannt. */
export const DOC_RULES = ['tests/lint/adr-nummern.test.ts', 'tests/lint/plugin-removal-list.test.ts']

/**
 * Die Regeltests unter `sources`, die Doku lesen und in `DOC_RULES` fehlen, auch über eine Testhilfe. Workflows zählen
 * nicht: Sie sind Code.
 */
export function missingDocRules(sources) {
  const areas = [...areasOf(EVERY_AREA)]
  const readers = sources.filter(({ path, text }) => path.startsWith('tests/lint/') && readsAreas(text, areas))
  return importersOf(readers, sources).filter(
    (path) => /^tests\/lint\/.+\.test\.ts$/.test(path) && !DOC_RULES.includes(path)
  )
}

/** Je Bereich eine Datei, die es nicht geben muss: Es zählt nur der Ordner; Markdown der Wurzel zählt je Datei. */
const EVERY_AREA = ['docs/x.md', '.claude/x.md', '.scratch/x.md', '.minimap/x.md']

/**
 * Alle Tests, die Doku, Skills, Tickets oder Akten lesen: die Suite Doku der CI (testarchitektur/100). Aus dem Text der
 * Tests bestimmt, damit ein neuer Test von selbst dazugehört. `rootFiles`: die Markdown-Dateien der Wurzel.
 */
export function docTests(sources, rootFiles) {
  return [...docReaders([...EVERY_AREA, ...rootFiles], sources), ...DOC_RULES]
}

/** Kann eine dieser Dateien von einem Test gelesen werden? Dann lohnt es, die Testdateien zu lesen. */
export function touchesDocs(files) {
  return areasOf(files).size > 0
}
