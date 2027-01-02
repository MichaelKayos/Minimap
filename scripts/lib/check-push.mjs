// Was `npm run check:push` für die geänderten Dateien startet (infrastructure/31): die Prüfungen, die sonst erst die CI meldet,
// ohne Unit-Tests (die fährt `check:fast`). Befehle stehen in package.json; hier steht nur, was wann läuft.
import { join } from 'node:path'
import { oxlintSteps } from './parallel-steps.mjs'

const LINTED = /\.([cm]?[jt]s|vue)$/

/**
 * Was den gebauten Einstieg oder sein Budget ändert: die Quellen der Oberfläche, die Pakete darin (samt der Liste
 * toolingDependencies, die `npm run budget` liest), die Konfiguration des Builds und das Budget selbst.
 */
const ENTRY = [
  /^src\/(renderer|shared)\//,
  /^(package|package-lock)\.json$/,
  /^electron\.vite\.config\.ts$/,
  /^\.fallowrc\.jsonc$/,
  /^scripts\/quality\/entry-/,
  /^scripts\/lib\/(entry-budget|bundled-packages)\.mjs$/
]

/** Die Regeltests, die ein Zweig oft bricht und die keine andere Prüfung hier abdeckt; sie starten kein ESLint. */
export const RULE_TESTS = [
  'feste-texte',
  'typenpaket',
  'plugin-removal-list',
  'adr-nummern',
  'erzeugte-dateien',
  'rahmen-liste',
  'importeure-der-rahmen-stores'
].map((name) => `tests/lint/${name}.test.ts`)

/** Zeichen je ESLint-Aufruf: Windows nimmt höchstens 32.767 je Befehlszeile, samt Programm und Schaltern. */
const MAX_CHARS = 24_000

/** `files` in Gruppen, deren Namen (mit Trenner und Anführungszeichen) je höchstens `maxChars` Zeichen brauchen. */
export function batches(files, maxChars = MAX_CHARS) {
  /** @type {string[][]} */
  const groups = []
  let left = 0
  for (const file of files) {
    const size = file.length + 3
    const group = groups.at(-1)
    if (group && size <= left) {
      group.push(file)
      left -= size
    } else {
      groups.push([file])
      left = maxChars - size
    }
  }
  return groups
}

/** ESLint für die geänderten Dateien, die es noch gibt; mehrere Schritte nur bei sehr vielen Dateien. */
export function eslintSteps(node, root, changed, exists) {
  const groups = batches(changed.filter((file) => LINTED.test(file) && exists(file)))
  return groups.map((files, index) => ({
    name: `ESLint (geänderte Dateien${groups.length > 1 ? `, Teil ${index + 1} von ${groups.length}` : ''})`,
    file: node,
    // Heap wie in `lint:eslint`. Geänderte Dateien, die ESLint auslässt (`ignores`), sind kein Befund.
    args: [
      '--max-old-space-size=6144',
      join(root, 'node_modules', 'eslint', 'bin', 'eslint.js'),
      '--no-warn-ignored',
      ...files
    ]
  }))
}

/** Die Angaben von `npm run check:push`; was es nicht gibt, steht in `unknown`. */
export function checkPushOptions(args) {
  const isBase = (arg) => /^--basis=[^-]/.test(arg)
  return {
    full: args.includes('--voll'),
    base: args.find(isBase)?.slice('--basis='.length),
    unknown: args.filter((arg) => arg !== '--voll' && !isBase(arg))
  }
}

/**
 * Die Bahnen von `check:push` (`runLanes` in parallel-steps.mjs): Bahnen laufen nebeneinander, ihre Glieder
 * nacheinander, damit Typprüfung und Build (beide speicherhungrig) sich nicht treffen. `changed` sind alle geänderten
 * Dateien, auch gelöschte; `exists` sagt, ob es eine noch gibt. In der Vorgabe nur, was wenig Speicher braucht
 * (testarchitektur/102); `full` ergänzt Typprüfung, `quality:static` und nach einer Änderung am Einstieg Build und Budget. Ohne
 * `full` meldet sie das erste Tor der CI nach etwa drei Minuten. `small`: ein kleiner Rechner, ohne oxlint (infrastructure/45).
 */
export function checkPushLanes(node, root, npmCli, changed, exists, { full = false, small = false } = {}) {
  const npm = (script) => ({ name: `npm run ${script}`, file: node, args: [npmCli, 'run', script] })
  const eslint = eslintSteps(node, root, changed, exists).map((step) => [step])
  const ruleTests = {
    name: 'Regeltests (feste Texte, Typenpaket, Liste der Kern-Erweiterungen, ADR-Nummern, erzeugte Dateien, App-Rahmen)',
    file: node,
    args: [join(root, 'node_modules', 'vitest', 'vitest.mjs'), 'run', '--project', 'lint', ...RULE_TESTS]
  }
  const entry = changed.some((file) => ENTRY.some((pattern) => pattern.test(file)))
  return [
    ...(full ? [[[npm('typecheck')], ...(entry ? [[npm('build'), npm('budget')]] : [])]] : []),
    ...(eslint.length > 0 ? [eslint] : []),
    [[ruleTests]],
    [
      [npm('format:check')],
      // Immer: Was das Kit bündelt, folgt aus den Importen, und der Bau dauert unter einer Sekunde (infrastructure/48).
      [npm('kit:check')],
      ...oxlintSteps(node, root, { small }).map((step) => [step]),
      ...(full ? [[npm('quality:static')]] : [])
    ]
  ]
}
