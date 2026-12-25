// Startet fallow. Ohne Argumente (`npm run quality`, Teil von `npm run check`):
//   blockierend: `fallow dead-code` (ungenutzte Dateien, Exporte, Typen, Abhängigkeiten, doppelte Exporte)
//   `fallow architecture --cycles` (Import-Zyklen) und `fallow architecture --boundaries` (Grenzen
//   zwischen den Zonen, siehe `boundaries` in .fallowrc.jsonc), dazu dasselbe mit .fallowrc.main.jsonc (Ordner
//   des Hauptprozesses: nur über die Einstiegsdatei, ohne Kreis; architecture/108) und mit .fallowrc.frame.jsonc (der
//   App-Rahmen importiert keinen Bereich, verglichen mit den Ausgangslisten unter scripts/quality/app-frame/imports/;
//   oberflaechen-architektur/17); ein Befund beendet das Skript mit Exit 1.
//   `fallow dupes` (Duplikate), blockierend, seit es keine mehr gibt.
//   `fallow health` (Komplexität und CRAP): jede Funktion über einer Schwelle beendet das Skript mit Exit 1
//   (MAX_HEALTH_FINDINGS ist 0). Geprüft wird nur mit gemessener Coverage (siehe unten); ohne sie meldet das Skript
//   es und prüft nicht (quality/25); mit CI=true ist das ein Fehler (quality/39).
//   Die Zeilengrenze je Datei prüft ESLint (`max-lines` als Fehler in eslint.config.js).
// `npm run quality:static` (Argument `--static`): nur die Blöcke ohne Coverage (dead-code, Zyklen, Grenzen aller drei
//   Konfigurationen, Duplikate), blockierend. Die Schnellprüfung der CI ruft sie vor allen anderen Jobs auf (infrastructure/18).
// `npm run quality:health` (Argument `--health`): nur `fallow health` mit der Coverage aus `npm test`, blockierend wie
//   oben. Die CI ruft sie nach `npm test` auf.
// `npm run quality:change` (Argument `--change`): `fallow audit --base <Merge-Basis zu main oder origin/main, die jüngere>`, blockierend;
//   prüft nur, was die Änderung hinzufügt, und nennt neue Befunde zuerst, geerbte nur als Zahl. Befunde allein aus
//   geschätzter Coverage stehen getrennt und blockieren nicht (scripts/lib/audit-report.mjs, infrastructure/37); danach die
//   Ordner des Hauptprozesses und der App-Rahmen ganz (audit liest nur .fallowrc.jsonc). Ändert der Zweig nur Doku und Bilder, entfällt alles
//   (infrastructure/38). Weitere Argumente dahinter gehen an fallow audit, auch ein
//   eigenes `--base <Ref>` (etwa `npm run quality:change -- --base feature/fundament`).
// Sonst gehen die Argumente unverändert und berichtend an fallow, etwa `npm run quality -- health --format markdown`.
//
// fallow beendet sich mit 0 (keine Befunde), 1 (Befunde) oder 2 (Fehler, etwa eine kaputte
// Konfiguration). Eine Shell-Verknüpfung wie `|| true` gäbe es unter cmd.exe nicht, und sie
// würde auch Fehler verschlucken. Darum dieses kleine Skript.
//
// Coverage (quality/19): `npm test` schreibt coverage/coverage-final.json (Istanbul). Liegt die
// Datei da, bekommt fallow sie für gemessene statt geschätzte CRAP-Werte; sie stammt vom letzten
// `npm test` und kann darum veraltet sein. Über FALLOW_COVERAGE statt --coverage: `fallow dead-code`
// und `fallow dupes` lehnen --coverage ab („unexpected argument“, Exit 2), die Variable lesen nur
// health, audit und der kombinierte Lauf. Eigene Angaben (--coverage oder FALLOW_COVERAGE) gehen vor.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FRAME_CONFIG, frameConfig, judgeFrameRun, readFrameLists } from '../lib/app-frame.mjs'
import { judgeAuditRun } from '../lib/audit-report.mjs'
import { mainMergeBase, skipsFallow } from '../lib/change-scope.mjs'
import { gitIn } from '../lib/git-in.mjs'
import { judgeHealth } from '../lib/health-ceiling.mjs'

/**
 * Erlaubte Funktionen über einer Schwelle von `fallow health` (zyklomatisch, kognitiv, CRAP; Schwellen in
 * .fallowrc.jsonc), gemessen mit der Coverage aus `npm test`. Am 12. Dezember 2026 auf 0 abgebaut (zuvor ein Deckel,
 * der nur fallen durfte; quality/25): Jeder Befund ist ein Fehler (Entscheidung vom 10. Dezember 2026).
 * Wer eine Funktion über die Schwelle bringt, teilt sie oder testet sie.
 */
const MAX_HEALTH_FINDINGS = 0

const bin = createRequire(import.meta.url).resolve('fallow/bin/fallow')
const coverage = fileURLToPath(new URL('../../coverage/coverage-final.json', import.meta.url))
const args = process.argv.slice(2)
const env = { ...process.env }
// GitHub Actions setzt CI=true. In der CI ist ein fehlender Messwert (Coverage, Lint-Bericht) ein Fehler, lokal ein Hinweis.
const ci = env.CI === 'true' || env.CI === '1'
// Ohne Coverage-Blöcke braucht es weder die Datei noch den Hinweis auf sie.
const staticOnly = args[0] === '--static'

if (!staticOnly && !env.FALLOW_COVERAGE && !args.some((arg) => arg === '--coverage' || arg.startsWith('--coverage='))) {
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
    console.error('\nfallow läuft hier nur berichtend (testarchitektur/56): Befunde lassen den Lauf nicht scheitern.')
    return 0
  }
  return status
}

// Komplexität und CRAP: jeder Befund über MAX_HEALTH_FINDINGS ist ein Fehler. Gibt den Exit-Status zurück.
function healthCeiling() {
  console.error('\n> fallow health')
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

const git = gitIn(fileURLToPath(new URL('../../', import.meta.url)))

function mergeBase() {
  const base = mainMergeBase(git)
  if (base) return base
  console.error('Keine Merge-Basis zu main gefunden (weder main noch origin/main).')
  process.exit(2)
}

// `fallow audit` mit dem Urteil aus scripts/lib/audit-report.mjs. Gibt den Exit-Status zurück.
function audit(auditArgs) {
  // Wer ein eigenes Format oder die Hilfe will, bekommt fallow unverändert.
  if (auditArgs.some((arg) => /^(--format|--help|-[fh]$)/.test(arg))) return step(['audit', ...auditArgs])
  const fallowArgs = ['audit', ...auditArgs, '--format', 'json']
  console.error(`\n> fallow ${fallowArgs.join(' ')}`)
  const verdict = judgeAuditRun(
    spawnSync(process.execPath, [bin, ...fallowArgs], {
      env,
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'inherit']
    })
  )
  console.error(verdict.message)
  return verdict.exit
}

// Die Ordner des Hauptprozesses: eigene Datei, weil `publicFiles` sonst auch die Unit-Tests träfe.
const mainFolders = ['architecture', '--boundaries', '--config', '.fallowrc.main.jsonc']

// Der App-Rahmen: Zonen aus .fallowrc.frame.jsonc und classes.json, die heutigen Verstöße aus den Ausgangslisten. fallow
// kennt für Grenzen nur eine eigene Baseline-Datei; die wäre eine zweite Liste und nennt keine verwaiste Zeile.
// Das Urteil steht in scripts/lib/app-frame.mjs. Gibt den Exit-Status zurück.
function frameBoundary() {
  mkdirSync(dirname(FRAME_CONFIG), { recursive: true })
  writeFileSync(FRAME_CONFIG, frameConfig())
  const fallowArgs = ['architecture', '--boundaries', '--config', FRAME_CONFIG, '--format', 'json', '--quiet']
  console.error(`\n> fallow ${fallowArgs.join(' ')}`)
  const verdict = judgeFrameRun(
    spawnSync(process.execPath, [bin, ...fallowArgs], {
      env,
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'inherit']
    }),
    readFrameLists()
  )
  console.error(verdict.message)
  return verdict.exit
}

if (args[0] === '--change') {
  const rest = args.slice(1)
  // Ein eigenes --base (etwa der Zweig, auf dem aufgebaut wird) geht vor.
  const ownBase = rest.some((arg) => arg === '--base' || arg.startsWith('--base='))
  if (skipsFallow(git, rest)) {
    console.error('fallow ausgelassen: Die Änderung betrifft weder Code noch Konfiguration.')
    process.exit(0)
  }
  const status = audit([...(ownBase ? [] : ['--base', mergeBase()]), ...rest])
  process.exit(status || step(mainFolders) || frameBoundary())
}
if (args[0] === '--health') process.exit(healthCeiling())

/** Blockierend ohne Coverage: erster Befund oder Fehler beendet den Lauf. */
function staticBlocks() {
  for (const blocking of [
    ['dead-code'],
    ['architecture', '--cycles'],
    ['architecture', '--boundaries'],
    mainFolders,
    ['dupes']
  ]) {
    const status = step(blocking)
    if (status !== 0) process.exit(status)
  }
  const frame = frameBoundary()
  if (frame !== 0) process.exit(frame)
}

if (staticOnly) {
  staticBlocks()
  process.exit(0)
}
if (args.length > 0) process.exit(reporting(args))

staticBlocks()
process.exit(healthCeiling())
