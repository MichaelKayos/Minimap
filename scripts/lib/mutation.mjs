// Mutationstests mit Stryker (testing/103, testarchitektur/106): welche Tests zu einer Datei gehören, was die Nacht als Nächstes prüft und
// was in der Zusammenfassung steht. Stryker wählt von sich aus jeden Test, der die Datei mittelbar importiert; für eine Datei
// in src/shared ist das fast die ganze Suite, und ein Lauf endete nicht in 40 Minuten. Darum nur die eigenen Tests:
// `tests/unit/<pfad>/<name>*.test.ts`. Ein Mutant, den nur ein fremder Test bemerkt, gilt als überlebend.
import { createHash } from 'node:crypto'
import { posix } from 'node:path'

/** Was die Nacht prüft: der übertragbare Kern, ohne Typen und Texte. */
const CORE = /^src\/(shared|main\/ports)\/(?!i18n\/).+(?<!\.d)\.ts$/

/** Die eigenen Tests einer Datei unter `src/`; `tests`: alle Testdateien. */
export function ownTests(file, tests) {
  const stem = `tests/unit/${file.replace(/^src\//, '').replace(/\.ts$/, '')}.`
  return tests.filter((test) => test.startsWith(stem) && test.endsWith('.test.ts')).sort()
}

/**
 * Fingerabdruck einer Datei samt ihren Tests: Ist er unverändert, gilt das Ergebnis weiter. Was die Datei importiert, zählt
 * nicht mit.
 */
export function fingerprint(texts) {
  const hash = createHash('sha256')
  for (const text of texts) hash.update(text).update('\0')
  return hash.digest('hex').slice(0, 16)
}

/**
 * Die Dateien, die noch kein gültiges Ergebnis haben, zuletzt geänderte zuerst. `files`: Pfade aus Git; `changedAt`: Zeit des
 * letzten Commits je Pfad; `hashOf`: Fingerabdruck; `state`: Ergebnisse früherer Nächte.
 */
export function mutationQueue({ files, tests, changedAt, hashOf, state }) {
  return files
    .filter((file) => CORE.test(file))
    .map((file) => ({ file, tests: ownTests(file, tests) }))
    .filter((one) => one.tests.length > 0)
    .map((one) => ({ ...one, hash: hashOf(one) }))
    .filter(({ file, hash }) => state[file]?.hash !== hash)
    .sort((a, b) => (changedAt.get(b.file) ?? 0) - (changedAt.get(a.file) ?? 0) || (a.file < b.file ? -1 : 1))
}

/** Zählt die Mutanten einer Datei aus dem JSON-Bericht von Stryker; ohne Bericht zur Datei lauter Nullen. */
export function countMutants(report, file) {
  const entry = Object.entries(report?.files ?? {}).find(([path]) =>
    posix.normalize(path.replaceAll('\\', '/')).endsWith(file)
  )
  const of = (...statuses) => (entry?.[1].mutants ?? []).filter(({ status }) => statuses.includes(status)).length
  return { killed: of('Killed', 'Timeout'), survived: of('Survived', 'NoCoverage') }
}

/** Anteil der bemerkten Mutanten in Prozent, eine Stelle; null ohne Mutanten. */
export function score({ killed = 0, survived = 0 }) {
  const all = killed + survived
  return all === 0 ? null : Math.round((killed / all) * 1000) / 10
}

const percent = (value) => (value === null ? '–' : `${value.toFixed(1).replace('.', ',')} %`)
const totalOf = (state) =>
  Object.values(state).reduce(
    (sum, { killed = 0, survived = 0 }) => ({ killed: sum.killed + killed, survived: sum.survived + survived }),
    { killed: 0, survived: 0 }
  )

/** Die Änderung zum früheren Ergebnis der Datei in Prozentpunkten. */
function change(now, before) {
  if (!before || before.failed) return 'neu'
  const [a, b] = [score(now), score(before)]
  if (a === null || b === null || a === b) return '='
  return `${a > b ? '+' : '−'}${Math.abs(a - b)
    .toFixed(1)
    .replace('.', ',')}`
}

/**
 * Die Zusammenfassung einer Nacht als Markdown. `checked`: in dieser Nacht geprüfte Dateien; `before` und `after`: Stand
 * vorher und nachher; `left`: wie viele Dateien noch warten.
 */
export function nightSummary({ checked, before, after, left }) {
  const failed = checked.filter((file) => after[file]?.failed)
  const done = checked.filter((file) => !after[file]?.failed)
  const rows = done
    .toSorted((a, b) => (after[b].survived ?? 0) - (after[a].survived ?? 0))
    .map(
      (file) =>
        `| ${file} | ${percent(score(after[file]))} | ${after[file].survived} | ${change(after[file], before[file])} |`
    )
  return [
    '## Mutationstests',
    '',
    `Wert über alle geprüften Dateien: ${percent(score(totalOf(after)))} (Vornacht: ${percent(score(totalOf(before)))}). Heute ${done.length} Dateien, ${left} warten.`,
    '',
    ...(rows.length > 0
      ? ['| Datei | Wert | Überlebende Mutanten | Änderung |', '| --- | --- | --- | --- |', ...rows, '']
      : []),
    ...(failed.length > 0
      ? ['Nicht geprüft:', '', ...failed.map((file) => `- ${file}: ${after[file].failed}`), '']
      : [])
  ].join('\n')
}
