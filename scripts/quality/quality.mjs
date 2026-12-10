// Startet fallow. Ohne Argumente (`npm run quality`, Teil von `npm run check`):
//   blockierend: `fallow dead-code` (ungenutzte Dateien, Exporte, Typen, Abhängigkeiten, doppelte Exporte)
//   `fallow architecture --cycles` (Import-Zyklen) und `fallow architecture --boundaries` (Grenzen
//   zwischen den Zonen, siehe `boundaries` in .fallowrc.jsonc), dazu dasselbe mit .fallowrc.main.jsonc (Ordner
//   des Hauptprozesses: nur über die Einstiegsdatei, ohne Kreis; codebase-quality/77); ein Befund beendet das
//   Skript mit Exit 1.
//   gegen einen Deckel: `fallow health` (Komplexität und CRAP). Mehr Funktionen über einer Schwelle als
//   MAX_HEALTH_FINDINGS beendet das Skript mit Exit 1; weniger meldet nur, dass der Deckel sinken soll. Kein Fehler,
//   weil die Coverage je System verschieden ist (übersprungene Tests unter Windows, macOS, Linux).
//   Der Deckel gilt nur mit gemessener Coverage (siehe unten); ohne sie meldet das Skript es und prüft nicht
//   (codebase-quality/62); mit CI=true ist das ein Fehler (codebase-quality/91).
//   gegen einen zweiten Deckel: Dateien über der Zeilengrenze (`max-lines`), MAX_LONG_FILES, gezählt aus dem Bericht
//   von `npm run lint` (codebase-quality/89); fehlt der Bericht, wird nicht geprüft (mit CI=true: Fehler; codebase-quality/91).
//   berichtend: `fallow dupes` (Duplikate); Befunde ändern den Exit-Code nicht (codebase-quality/06).
// `npm run quality:change` (Argument `--change`): `fallow audit --base <Merge-Basis zu main>`, blockierend;
//   prüft nur, was die Änderung hinzufügt; danach die Ordner des Hauptprozesses ganz (audit liest nur
//   .fallowrc.jsonc, und dort steht heute kein Befund). Weitere Argumente dahinter gehen an fallow audit, auch ein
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
import { judgeHealth } from '../lib/health-ceiling.mjs'
import { judgeMaxLines, judgeMissingMaxLinesReport } from '../lib/max-lines-ceiling.mjs'

/**
 * Deckel für Funktionen über einer Schwelle von `fallow health` (zyklomatisch, kognitiv, CRAP; Schwellen in
 * .fallowrc.jsonc), gemessen mit der Coverage aus `npm test`. Stand vom 10. Dezember 2026 nach Welle 6: 37 (größtes Ergebnis der drei CI-Läufe: 37, 34, 37; Linux lokal 37; nach Welle 5: 39).
 * Die Zahl darf nur fallen. Es gibt keine Liste einzelner Befunde; wer eine Funktion teilt oder testet, senkt die Zahl.
 */
const MAX_HEALTH_FINDINGS = 37

/**
 * Deckel für Dateien über der Zeilengrenze (ESLint `max-lines`: 400 Codezeilen unter src/, 450 unter tests/;
 * codebase-quality/85, 89). Stand vom 10. Dezember 2026: 30 nach dem Teilen des Workflow-Katalogs, 29 nach technik/186, 28 nach codebase-quality/92, 27 nach dem Review von Welle 6.
 * Die Zahl darf nur fallen und wird von Hand gesenkt. Eine Datei über der Grenze wächst nicht; wer sie ändert, teilt sie,
 * wo es sich anbietet. Bei 0 wird `max-lines` in eslint.config.js ein Fehler und der Deckel entfällt (Entscheidung vom 10. Dezember 2026).
 * Gezählt werden die Warnungen des letzten `npm run lint` (reports/eslint-max-lines.json, vom Formatter
 * scripts/quality/lint-formatter.mjs), damit ESLint nicht ein zweites Mal läuft.
 */
const MAX_LONG_FILES = 27

const bin = createRequire(import.meta.url).resolve('fallow/bin/fallow')
const coverage = fileURLToPath(new URL('../../coverage/coverage-final.json', import.meta.url))
const args = process.argv.slice(2)
const env = { ...process.env }
// GitHub Actions setzt CI=true. In der CI ist ein fehlender Messwert (Coverage, Lint-Bericht) ein Fehler, lokal ein Hinweis.
const ci = env.CI === 'true' || env.CI === '1'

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

// Komplexität und CRAP gegen den Deckel. Gibt den Exit-Status zurück.
function healthCeiling() {
  console.error('\n> fallow health (Deckel)')
  const result = spawnSync(process.execPath, [bin, 'health', '--format', 'json', '--report-only'], {
    env,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'inherit']
  })
  let report
  try {
    report = JSON.parse(result.stdout)
  } catch {
    console.error('fallow health lieferte kein lesbares JSON.')
    return 2
  }
  const verdict = judgeHealth(report, MAX_HEALTH_FINDINGS, ci)
  console.error(verdict.message)
  return verdict.exit
}

// Dateien über der Zeilengrenze gegen den Deckel. Gibt den Exit-Status zurück.
function maxLinesCeiling() {
  console.error('\n> max-lines (Deckel)')
  const report = fileURLToPath(new URL('../../reports/eslint-max-lines.json', import.meta.url))
  if (!existsSync(report)) {
    const missing = judgeMissingMaxLinesReport(ci)
    console.error(missing.message)
    return missing.exit
  }
  let files
  try {
    files = JSON.parse(readFileSync(report, 'utf8')).files
  } catch {
    files = undefined
  }
  if (!Array.isArray(files)) {
    console.error('reports/eslint-max-lines.json ist nicht lesbar; `npm run lint` erneut ausführen.')
    return 2
  }
  const verdict = judgeMaxLines(files, MAX_LONG_FILES)
  console.error(verdict.message)
  return verdict.exit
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

// Die Ordner des Hauptprozesses: eigene Datei, weil `publicFiles` sonst auch die Unit-Tests träfe.
const mainFolders = ['architecture', '--boundaries', '--config', '.fallowrc.main.jsonc']

if (args[0] === '--change') {
  const rest = args.slice(1)
  // Ein eigenes --base (etwa der Zweig, auf dem aufgebaut wird) geht vor.
  const ownBase = rest.some((arg) => arg === '--base' || arg.startsWith('--base='))
  const status = step(['audit', ...(ownBase ? [] : ['--base', mergeBase()]), ...rest])
  process.exit(status !== 0 ? status : step(mainFolders))
}
if (args.length > 0) process.exit(reporting(args))

// Blockierend: erster Befund oder Fehler beendet den Lauf. Reihenfolge: erst die blockierenden Schritte,
// dann die berichtenden, damit ein Befund nicht hinter langer Ausgabe verschwindet.
for (const blocking of [['dead-code'], ['architecture', '--cycles'], ['architecture', '--boundaries'], mainFolders]) {
  const status = step(blocking)
  if (status !== 0) process.exit(status)
}
process.exit(Math.max(reporting(['dupes']), healthCeiling(), maxLinesCeiling()))
