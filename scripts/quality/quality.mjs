// Startet fallow. Ohne Argumente (`npm run quality`, Teil von `npm run check`):
//   blockierend: `fallow dead-code` (ungenutzte Dateien, Exporte, Typen, Abhängigkeiten, doppelte Exporte)
//   `fallow architecture --cycles` (Import-Zyklen) und `fallow architecture --boundaries` (Grenzen
//   zwischen den Zonen, siehe `boundaries` in .fallowrc.jsonc); ein Befund beendet das Skript mit Exit 1.
//   Dazu das Budget für den Einstieg der Oberfläche (scripts/quality/entry-budget.json, technik/142):
//   `fallow list --entry-weight` darf über der Toleranz nicht wachsen, und Pakete wie vue-flow
//   und shiki laden nicht vor dem ersten Bild.
//   berichtend: `fallow dupes` und `fallow health` (Duplikate, Komplexität, CRAP); Befunde ändern
//   den Exit-Code nicht, bis codebase-quality/06 entschieden ist.
// `npm run quality:change` (Argument `--change`): `fallow audit --base <Merge-Basis zu main>`, blockierend;
//   prüft nur, was die Änderung hinzufügt. Weitere Argumente dahinter gehen an fallow audit, auch ein
//   eigenes `--base <Ref>` (etwa `npm run quality:change -- --base feature/fundament`).
// Sonst gehen die Argumente unverändert und berichtend an fallow, etwa `npm run quality -- health --format markdown`.
//
// fallow beendet sich mit 0 (keine Befunde), 1 (Befunde) oder 2 (Fehler, etwa eine kaputte
// Konfiguration). Eine Shell-Verknüpfung wie `|| true` gäbe es unter cmd.exe nicht, und sie
// würde auch Fehler verschlucken. Darum dieses kleine Skript.
//
// Coverage (codebase-quality/13): `npm test` schreibt coverage/coverage-final.json (Istanbul). Liegt die
// Datei da, bekommt fallow sie für gemessene statt geschätzte CRAP-Werte; sie stammt vom letzten
// `npm test` und kann darum veraltet sein. Über FALLOW_COVERAGE statt --coverage: `fallow dead-code`
// und `fallow dupes` lehnen --coverage ab („unexpected argument“, Exit 2), die Variable lesen nur
// health, audit und der kombinierte Lauf. Eigene Angaben (--coverage oder FALLOW_COVERAGE) gehen vor.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { entryBudgetProblems } from '../lib/entry-budget.mjs'

const bin = createRequire(import.meta.url).resolve('fallow/bin/fallow')
const coverage = fileURLToPath(new URL('../../coverage/coverage-final.json', import.meta.url))
const args = process.argv.slice(2)
const env = { ...process.env }

if (!env.FALLOW_COVERAGE && !args.some((arg) => arg === '--coverage' || arg.startsWith('--coverage='))) {
  // Ohne Datei läuft fallow wie bisher; eine fehlende Datei in FALLOW_COVERAGE wäre für fallow ein Fehler.
  if (existsSync(coverage)) env.FALLOW_COVERAGE = coverage
  else
    console.error(
      'Keine Coverage (coverage/coverage-final.json): CRAP-Werte sind geschätzt. Erst `npm test` ausführen.'
    )
}

function run(fallowArgs, stdio) {
  const result = spawnSync(process.execPath, [bin, ...fallowArgs], { stdio, env })
  if (result.error) {
    console.error(`fallow konnte nicht gestartet werden: ${result.error.message}`)
    process.exit(2)
  }
  // Ein Abbruch durch Signal hat keinen Status; das ist ein Fehler, kein Befund.
  if (result.status === null) process.exit(2)
  return result.status
}

// Der npm-Starter von fallow endet auch mit 1, wenn das Binärpaket der Plattform fehlt oder
// seine Signatur nicht stimmt. Das sähe aus wie ein Befund. Darum erst prüfen, ob fallow läuft.
if (run(['--version'], ['ignore', 'ignore', 'inherit']) !== 0) {
  console.error('fallow ist nicht lauffähig (siehe Meldung oben); `npm ci` erneut ausführen.')
  process.exit(2)
}

// Gibt den Status des Schritts zurück; 1 heißt Befunde, alles andere außer 0 ist ein Fehler.
function step(fallowArgs) {
  console.error(`\n> fallow ${fallowArgs.join(' ')}`)
  return run(fallowArgs, 'inherit')
}

function reporting(fallowArgs) {
  const status = step(fallowArgs)
  if (status === 1) {
    // fallow schreibt am Ende „Failed: …“; der Schritt gilt trotzdem als bestanden.
    // Auf stderr, damit umgeleitete Ausgabe (etwa --format markdown > datei) sauber bleibt.
    console.error('\nfallow läuft hier nur berichtend (codebase-quality/06): Befunde lassen den Lauf nicht scheitern.')
    return 0
  }
  return status
}

// Merge-Basis der Änderung zu main (lokal, sonst origin/main).
function mergeBase() {
  for (const ref of ['main', 'origin/main']) {
    const result = spawnSync('git', ['merge-base', 'HEAD', ref], { encoding: 'utf8' })
    if (result.status === 0 && result.stdout.trim()) return result.stdout.trim()
  }
  console.error('Keine Merge-Basis zu main gefunden (weder main noch origin/main).')
  process.exit(2)
}

// Das Budget für den Einstieg; 0 eingehalten, 1 verletzt, 2 fallow lieferte keinen lesbaren Bericht.
function entryBudget() {
  console.error('\n> Budget für den Einstieg (fallow list --entry-weight)')
  const budget = JSON.parse(readFileSync(new URL('./entry-budget.json', import.meta.url), 'utf8'))
  const result = spawnSync(
    process.execPath,
    [bin, 'list', '--entry-weight', budget.entry, '--format', 'json', '--quiet'],
    { encoding: 'utf8', env, maxBuffer: 64 * 1024 * 1024 }
  )
  let report
  try {
    report = JSON.parse(result.stdout)
  } catch {
    console.error(`fallow list lieferte keinen lesbaren Bericht (Status ${result.status}).\n${result.stderr}`)
    return 2
  }
  const problems = entryBudgetProblems(report, budget)
  for (const problem of problems) console.error(problem)
  return problems.length > 0 ? 1 : 0
}

if (args[0] === '--change') {
  const rest = args.slice(1)
  // Ein eigenes --base (etwa der Zweig, auf dem aufgebaut wird) geht vor.
  const ownBase = rest.some((arg) => arg === '--base' || arg.startsWith('--base='))
  process.exit(step(['audit', ...(ownBase ? [] : ['--base', mergeBase()]), ...rest]))
}
if (args.length > 0) process.exit(reporting(args))

// Blockierend: erster Befund oder Fehler beendet den Lauf. Reihenfolge: erst die blockierenden Schritte,
// dann die berichtenden, damit ein Befund nicht hinter langer Ausgabe verschwindet.
const budgetStatus = entryBudget()
if (budgetStatus !== 0) process.exit(budgetStatus)
for (const blocking of [['dead-code'], ['architecture', '--cycles'], ['architecture', '--boundaries']]) {
  const status = step(blocking)
  if (status !== 0) process.exit(status)
}
process.exit(Math.max(reporting(['dupes']), reporting(['health'])))
