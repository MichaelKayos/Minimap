import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { access, copyFile, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { basename, delimiter, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { installFakeClaude } from '../fake-claude/install.mjs'
import { seedFixtures } from './fixtures/fixtures.mjs'
import { emptyLoginHome } from '../../scripts/lib/login-home.mjs'
import { takeTurn } from '../../scripts/lib/machine-queue.mjs'
import {
  KERN,
  e2eFiles,
  fileFilters,
  outputName,
  reportName,
  stageSpecs,
  timedShard
} from '../../scripts/lib/e2e-plan.mjs'
import { affectedSpecs } from '../../scripts/lib/e2e-affected.mjs'
import { loadImpact } from '../../scripts/lib/e2e-impact.mjs'
import { timedSpecs } from './timed-specs.mjs'
import { listedCases } from './listed-cases.mjs'
import { compareCases, interventionLines, verdictLines, verdictPasses } from '../../scripts/lib/e2e-expected.mjs'
import { keepSeededProfile } from '../../scripts/lib/e2e-profile.mjs'
import { newRunFolder } from '../../scripts/lib/generated-files.mjs'
import {
  REPEAT_BUDGET_MS,
  planLine,
  repeatLines,
  repeatOutcome,
  repeatPlan,
  tracePasses
} from '../../scripts/lib/e2e-repeat.mjs'

const screenshots = process.argv.includes('--screenshots')
// `--real-only`: nur die zweite Stufe, etwa beim Arbeiten an ihr.
const realOnly = process.argv.includes('--real-only')
// `--stage=<name>`: nur diese Stufe (fake, real, sprache, englisch, latenz; latenz nur so).
const only = process.argv.find((arg) => arg.startsWith('--stage='))?.slice('--stage='.length)
// `--skip-stage=<name>[,<name>]`: diese Stufen nicht, etwa wenn parallel.mjs die erste in Teilen fährt.
const skipped = (
  process.argv.find((arg) => arg.startsWith('--skip-stage='))?.slice('--skip-stage='.length) ?? ''
).split(',')
// `--shard=<i>/<n>`: nur der i-te von n Teilen, damit die CI die Stufe auf parallele Jobs verteilt und keiner das
// Joblimit erreicht. Nur mit einer Stufe. Die erste Stufe (`--stage=fake` oder `--screenshots`) teilt nach den Zeiten
// in tests/e2e/timings.json wie parallel.mjs (infrastructure/21), die übrigen und ein Lauf ohne Messung nach Fällen
// (Playwright `--shard`).
const shard = process.argv.find((arg) => arg.startsWith('--shard='))?.slice('--shard='.length)
const shardParts = shard?.match(/^(\d+)\/(\d+)$/)
if (shard !== undefined) {
  const [index, total] = [Number(shardParts?.[1]), Number(shardParts?.[2])]
  if (!shardParts || index < 1 || index > total) {
    console.error(`--shard=${shard}: erwartet <i>/<n> mit 1 ≤ i ≤ n, etwa --shard=1/3.`)
    process.exit(1)
  }
  if (!only && !screenshots) {
    console.error('--shard nur mit genau einer Stufe: --stage=<name> oder --screenshots.')
    process.exit(1)
  }
}
// `--part=<i>`: ein Teil aus parallel.mjs, der seine Dateien mit `--files` bekommt. Die Nummer
// steht wie die von `--shard` im Namen des Berichts (`fake-<i>-result.json`).
const part = process.argv.find((arg) => arg.startsWith('--part='))?.slice('--part='.length)
if (part !== undefined && (!/^[1-9]\d*$/.test(part) || shard !== undefined)) {
  console.error(`--part=${part}: erwartet eine Nummer ab 1, nicht zusammen mit --shard.`)
  process.exit(1)
}

/** Die geänderten Pfade seit der Abzweigung von `ref`, samt ungespeicherter und neuer Dateien; ohne Git `undefined`. */
function changedPaths(ref) {
  const repo = resolve(import.meta.dirname, '../..')
  const git = (...args) =>
    execFileSync('git', args, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
  try {
    const [base] = git('merge-base', 'HEAD', ref)
    if (!base) return undefined
    return [...git('diff', '--name-only', '--no-renames', base), ...git('ls-files', '--others', '--exclude-standard')]
  } catch {
    return undefined
  }
}

/**
 * `--affected[=<ref>]`: nur die Spec-Dateien, die der Diff gegen die Abzweigung von `<ref>` (ohne
 * Angabe `main`) samt ungespeicherter Änderungen berührt (scripts/lib/e2e-affected.mjs). Ohne
 * Treffer läuft der Kern, bei Unbekanntem die ganze erste Stufe. Gibt die Filter für Playwright.
 */
function affectedFilters(argv) {
  const arg = argv.find((entry) => entry === '--affected' || entry.startsWith('--affected='))
  if (arg === undefined) return undefined
  const ref = arg.slice('--affected='.length) || 'main'
  const specs = stageSpecs(import.meta.dirname)
  const changed = changedPaths(ref)
  // Die gemessene Zuordnung (testarchitektur/71), sonst allein die Tabelle.
  const impact = loadImpact(join(import.meta.dirname, 'impact.json'))
  const selection = changed
    ? affectedSpecs(changed, specs, impact)
    : /** @type {const} */ ({ scope: 'all', path: `keine Abzweigung von ${ref} gefunden` })
  if (selection.scope === 'all') {
    console.log(`Betroffen: die ganze erste Stufe (${selection.path}).`)
    return { filters: undefined }
  }
  const names = selection.scope === 'core' ? KERN : selection.files
  console.log(
    selection.scope === 'core'
      ? `Betroffen: keine Spec-Datei, es läuft der Kern: --files=${names.join(',')}`
      : `Betroffen (${names.length} Dateien): --files=${names.join(',')}`
  )
  return { filters: fileFilters(names) }
}

// `--files=07,raster` (Anfänge der Job-Ordner und Eigenschaften, oder Pfade ab tests/e2e/), `--kern` oder `--affected`: nur
// diese Dateien der ersten Stufe, für die schnelle Rückmeldung beim Arbeiten
// (scripts/lib/e2e-plan.mjs). Ohne `--stage` nur die erste Stufe.
const affected = affectedFilters(process.argv)
// `--list` mit `--affected`: nur nennen, nicht fahren.
if (affected && process.argv.includes('--list')) process.exit(0)
// Ein Teil aus parallel.mjs läuft unter dessen Anteil.
await takeTurn('test:e2e')

/**
 * Die Dateien des Teils nach Zeit (`--shard` der ersten Stufe), sonst `undefined`. Mit `--files`, `--kern` oder
 * `--affected` teilt er nur deren Dateien (testarchitektur/65: Entwürfe in der CI). Ein leerer Teil endet grün, bevor
 * Playwright listet: Die Fallliste verlangt sonst mindestens einen Fall (scripts/lib/e2e-expected.mjs).
 */
async function timedShardFiles() {
  if (!shardParts || !(only === 'fake' || screenshots)) return undefined
  const timed = await timedSpecs()
  const filters = (affected ? affected.filters : e2eFiles(process.argv))?.map((filter) => new RegExp(filter))
  const pool = filters
    ? timed?.specs.filter((spec) => filters.some((filter) => filter.test(`/e2e/${spec}`)))
    : timed?.specs
  const chosen = timed && pool && timedShard(pool, timed.timings, Number(shardParts[1]), Number(shardParts[2]))
  if (!chosen) return undefined
  if (!chosen.length) {
    console.log(`--shard=${shard}: Weniger Spec-Dateien als Teile, dieser Teil bleibt leer.`)
    process.exit(0)
  }
  console.log(`Teil ${shard} nach Zeit (tests/e2e/timings.json): ${chosen.join(', ')}`)
  return chosen
}
const timedFiles = await timedShardFiles()
const files = timedFiles ? fileFilters(timedFiles) : affected ? affected.filters : e2eFiles(process.argv)
// Ein Teil nach Zeit hat seine Dateien schon; Playwright teilt dann nicht noch einmal.
const playwrightShard = timedFiles ? undefined : shard
const firstStageOnly = files !== undefined || affected !== undefined

const artifacts = resolve(import.meta.dirname, '../../artifacts/e2e')
// Ein gemeinsamer Ordner, wenn `parallel.mjs` mehrere Läufe zugleich startet.
process.env.MINIMAP_E2E_ARTIFACTS ??= await newRunFolder(artifacts)
console.log(`E2E-Protokolle: ${process.env.MINIMAP_E2E_ARTIFACTS}`)
process.env.MINIMAP_E2E_NODE = process.execPath
delete process.env.ELECTRON_RENDERER_URL
// Die Tests prüfen deutsche Texte: Die Sprache des Rechners darf nicht mitspielen.
process.env.MINIMAP_LANGUAGE = 'de'

/**
 * Unter Linux läuft jede Stufe auf einer eigenen, virtuellen Anzeige (`xvfb-run`), wenn es
 * installiert ist: Auf dem echten Bildschirm bekommt ein offenes Fenster keine Bilder mehr,
 * sobald der Bildschirm ausgeht oder gesperrt wird, und die Fälle laufen in Zeitüberschreitungen
 * (testarchitektur/18). `MINIMAP_E2E_DISPLAY=host` nimmt den echten Bildschirm, etwa zum Zusehen.
 */
async function virtualDisplay() {
  if (process.platform !== 'linux' || process.env.MINIMAP_E2E_DISPLAY === 'host') return undefined
  for (const folder of (process.env.PATH ?? '').split(delimiter).filter(Boolean)) {
    const candidate = join(folder, 'xvfb-run')
    if (
      await access(candidate).then(
        () => true,
        () => false
      )
    ) {
      // `-a`: freie Anzeigenummer, damit Stufen und parallele Läufe sich nicht stören.
      return [candidate, '-a', '-s', '-screen 0 2560x1600x24']
    }
  }
  return undefined
}

const display = await virtualDisplay()
if (process.platform === 'linux') {
  if (display) console.log('E2E auf virtueller Anzeige (xvfb-run).')
  else if (process.env.MINIMAP_E2E_DISPLAY === 'host')
    console.log('E2E auf dem echten Bildschirm (MINIMAP_E2E_DISPLAY=host).')
  else {
    // Ohne xvfb-run öffneten die Fenster auf dem Bildschirm des Entwicklers und nähmen ihm den Fokus (testing/28).
    console.error(
      'xvfb-run fehlt: Die E2E-Fenster würden auf Ihrem Bildschirm erscheinen und den Fokus nehmen.\n' +
        '  Installieren: sudo apt install xvfb (Debian, Ubuntu), sudo dnf install xorg-x11-server-Xvfb (Fedora).\n' +
        '  Oder bewusst sichtbar laufen: MINIMAP_E2E_DISPLAY=host npm run test:e2e'
    )
    process.exit(1)
  }
}
// Unter macOS gibt es kein xvfb-run: Ohne `MINIMAP_E2E_DISPLAY=host` (und nicht in der CI)
// starten die E2E-Fenster im Hintergrund, damit sie beim Arbeiten nicht den Fokus nehmen.
if (process.platform === 'darwin' && !process.env.CI) {
  if (process.env.MINIMAP_E2E_DISPLAY === 'host') {
    console.log('E2E im Vordergrund (MINIMAP_E2E_DISPLAY=host).')
  } else {
    process.env.MINIMAP_E2E_BACKGROUND ??= '1'
    if (process.env.MINIMAP_E2E_BACKGROUND === '1') {
      console.log('E2E im Hintergrund ohne Fokus (MINIMAP_E2E_DISPLAY=host für Vordergrund).')
    }
  }
}

/** Der Protokollordner des Laufs. @param {string} root Testprofil der Stufe, falls keiner gesetzt ist */
const artifactsOf = (root) => process.env.MINIMAP_E2E_ARTIFACTS ?? root

/** JSON aus Text, bei ungültigem Text `undefined`. @param {string} text @returns {unknown} */
function parsedJson(text) {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

/**
 * @typedef {{ output: string, args: string[], trace?: string | undefined, grep?: string, artifacts?: string }} Pass
 * Ein Durchgang: Ordner für Playwright (`outputName`) unter den Protokollen, Argumente (Teil, Dateien), dazu
 * MINIMAP_E2E_TRACE, MINIMAP_E2E_GREP und der Protokollordner, falls er sie anders braucht als der Lauf.
 * @typedef {{ root: string, mismatches: string, list: unknown, report: string, mismatched: string,
 *   verdict: import('../../scripts/lib/e2e-expected.mjs').Verdict, exitCode: number | null,
 *   signal: string | null, after: (() => Promise<void>) | undefined }} PassOutcome
 */

/**
 * Ein Durchgang von Playwright für eine Stufe in einem eigenen, temporären Testprofil. `conclude` bekommt das Ergebnis,
 * solange das Profil noch da ist (die README-Bilder liegen darin).
 * @template T
 * @param {string} stage
 * @param {(root: string, env: NodeJS.ProcessEnv) => Promise<(() => Promise<void>) | undefined>} prepare
 * @param {Pass} pass
 * @param {(outcome: PassOutcome) => Promise<T>} conclude
 * @returns {Promise<T>}
 */
async function playwrightPass(stage, prepare, pass, conclude) {
  const root = await realpath(await mkdtemp(join(tmpdir(), `minimap-e2e-${stage}-`)))
  const logs = pass.artifacts ?? artifactsOf(root)
  // Hierhin schreibt harness.mjs, was der Hauptprozess schickte und nicht zum Vertrag passte (testing/29).
  const mismatches = join(root, 'contract-mismatches.log')
  // Hierhin schreibt support/interventions.mjs, was das Gerüst wiederholen oder hart beenden musste (testarchitektur/96).
  const interventions = join(root, 'interventions.log')
  /** @type {NodeJS.ProcessEnv} */
  const env = {
    ...process.env,
    MINIMAP_E2E_ROOT: root,
    MINIMAP_E2E_MISMATCHES: mismatches,
    MINIMAP_E2E_INTERVENTIONS: interventions,
    MINIMAP_E2E_STAGE: stage,
    // Je Stufe und Teil ein eigener Ordner für Playwright (`outputDir` in playwright.config.mjs).
    MINIMAP_E2E_OUTPUT: join(logs, pass.output),
    MINIMAP_E2E_ARTIFACTS: logs,
    CLAUDE_CONFIG_DIR: join(root, 'claude'),
    ...(pass.trace === undefined ? {} : { MINIMAP_E2E_TRACE: pass.trace }),
    ...(pass.grep === undefined ? {} : { MINIMAP_E2E_GREP: pass.grep })
  }
  try {
    const after = await prepare(root, env)
    await keepSeededProfile(root)
    const cli = fileURLToPath(import.meta.resolve('@playwright/test/cli'))
    const config = join(import.meta.dirname, 'playwright.config.mjs')
    const command = [process.execPath, cli, 'test', '--config', config, ...pass.args]
    // Die Fälle derselben Auswahl, gegen die der Lauf danach geprüft wird (scripts/lib/e2e-expected.mjs).
    const list = await listedCases(process.execPath, command.slice(1), env)
    const [file, ...args] = display ? [...display, ...command] : command
    if (file === undefined) throw new Error('Kein Programm zum Starten der Suite.')
    const worker = spawn(file, args, { stdio: 'inherit', env })
    const [exitCode, signal] = await once(worker, 'close')
    // Der JSON-Bericht entsteht erst, wenn Playwright samt Abbau der App fertig ist.
    const report = await readFile(join(root, 'result.json'), 'utf8').catch(() => '{}')
    const mismatched = (await readFile(mismatches, 'utf8').catch(() => '')).trim()
    // Ein abgeschnittener Bericht gilt als unlesbar und steht so im Urteil (scripts/lib/e2e-expected.mjs).
    const intervened = (await readFile(interventions, 'utf8').catch(() => '')).trim()
    const verdict = compareCases(list, parsedJson(report), {
      contract: mismatched ? mismatched.split('\n') : [],
      interventions: intervened ? intervened.split('\n') : []
    })
    // Auch ein grüner Job der CI zeigt den Eingriff als Anmerkung.
    if (process.env.GITHUB_ACTIONS)
      for (const line of verdict.interventions) console.log(`::warning title=E2E (${stage})::${line}`)
    return await conclude({ root, mismatches, list, report, mismatched, verdict, exitCode, signal, after })
  } finally {
    await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
}

/**
 * Mit MINIMAP_E2E_TRACE=wiederholung (CI): jeder gescheiterte Fall einzeln noch einmal, mit Trace, nur zur Diagnose
 * (scripts/lib/e2e-repeat.mjs). Alles der Wiederholung liegt unter `<stufe>[-<teil>]-wiederholung/` (Bild des
 * Fensters, je Fall `playwright-<n>/`), damit sie nichts des ersten Durchgangs überschreibt. Die Zusammenfassung
 * daneben entsteht nach jedem Fall neu: Bricht die CI den Schritt ab (Frist, `fail-fast`), bleibt, was schon lief.
 * Am Urteil des Laufs ändert das nichts.
 * @param {string} stage
 * @param {(root: string, env: NodeJS.ProcessEnv) => Promise<(() => Promise<void>) | undefined>} prepare
 * @param {import('../../scripts/lib/e2e-expected.mjs').Verdict} verdict
 * @param {{ trace: string, name: string | undefined, dir: string }} options
 */
async function repeatFailures(stage, prepare, verdict, { trace, name, dir }) {
  const plan = repeatPlan(verdict)
  const line = planLine(plan)
  if (line) console.log(line)
  if (!('cases' in plan)) return
  const summary = join(dir, reportName(stage, name, 'wiederholung'))
  const folder = basename(summary, '.json')
  const started = Date.now()
  /** @type {import('../../scripts/lib/e2e-repeat.mjs').RepeatedCase[]} */
  const entries = []
  for (const [index, failed] of plan.cases.entries()) {
    if (Date.now() - started > REPEAT_BUDGET_MS) {
      entries.push({ path: failed.path, outcome: 'skipped', output: '' })
      continue
    }
    const output = `playwright-${index + 1}`
    console.log(`Einzeln mit Trace: ${failed.path}`)
    // Datei und Titel: MINIMAP_E2E_GREP allein wählt jeden Fall, dessen Titel den Text enthält.
    const args = fileFilters([failed.file]) ?? []
    const pass = { output, trace, grep: failed.title, args, artifacts: join(dir, folder) }
    const repeated = await playwrightPass(stage, prepare, pass, async ({ verdict }) => verdict).catch(() => undefined)
    if (repeated?.interventions.length) console.log(interventionLines(repeated).join('\n'))
    entries.push({ path: failed.path, outcome: repeatOutcome(repeated), output: `${folder}/${output}` })
    await writeFile(summary, JSON.stringify({ cases: entries }, null, 2))
  }
  console.log(repeatLines(entries).join('\n'))
  await writeFile(summary, JSON.stringify({ cases: entries }, null, 2))
}

/** Startet Playwright für eine Stufe; scheitert sie, mit MINIMAP_E2E_TRACE=wiederholung danach die Wiederholung. */
async function runStage(stage, prepare) {
  if ((only && only !== stage) || skipped.includes(stage) || (firstStageOnly && !only && stage !== 'fake')) return
  const name = part ?? shardParts?.[1]
  const traces = tracePasses(process.env.MINIMAP_E2E_TRACE)
  const args = [...(playwrightShard ? ['--shard', playwrightShard] : []), ...(stage === 'fake' ? (files ?? []) : [])]
  const pass = { output: outputName(stage, name), args, trace: traces.first }
  await playwrightPass(stage, prepare, pass, async (outcome) => {
    const { root, mismatches, list, report, mismatched, verdict, exitCode, signal, after } = outcome
    // Bericht, Liste und Urteil bleiben bei den Protokollen: `scripts/measure/e2e-timings.mjs` liest die Zeiten je
    // Datei aus dem Bericht.
    const saved = (/** @type {'result' | 'list' | 'verdict' | 'contract-mismatches'} */ kind) =>
      join(artifactsOf(root), reportName(stage, name, kind))
    if (mismatched) await copyFile(mismatches, saved('contract-mismatches'))
    await writeFile(saved('result'), report)
    await writeFile(saved('list'), JSON.stringify(list ?? {}))
    // Das Urteil liest parallel.mjs, bevor es gescheiterte Fälle einzeln wiederholt; Fehler außerhalb der Fälle und
    // Abweichungen vom Vertrag stehen darin, damit es dann nicht wiederholt.
    await writeFile(saved('verdict'), JSON.stringify(verdict, null, 2))
    if (mismatched) {
      throw new Error(
        `E2E (${stage}) fehlgeschlagen: Der Hauptprozess schickte, was nicht zum Vertrag passt:\n${[mismatched, ...interventionLines(verdict)].join('\n')}`
      )
    }
    // Jeder Fall, den Playwright für die Auswahl listet, ist bestanden; nur `test.fixme` (Quarantäne) zählt nicht.
    const lines = verdictLines(verdict).join('\n')
    if (exitCode !== 0 || !verdictPasses(verdict)) {
      const failure = new Error(`E2E (${stage}) fehlgeschlagen (${signal ?? `Exit-Code ${exitCode}`}): ${lines}`)
      // Die Wiederholung macht den Lauf nie grün, und ihr eigener Fehler verdeckt nicht den des Laufs.
      if (traces.repeat) {
        const options = { trace: traces.repeat, name, dir: artifactsOf(root) }
        await repeatFailures(stage, prepare, verdict, options).catch((error) =>
          console.warn(`Wiederholung abgebrochen: ${error instanceof Error ? error.message : error}`)
        )
      }
      throw failure
    }
    console.log(`E2E (${stage}) abgeschlossen: ${lines}`)
    await after?.()
  })
}

// Erste Stufe: Die Plattform ist ersetzt (tests/fakes/platform.ts).
if (!realOnly) {
  await runStage('fake', async (root, env) => {
    await seedFixtures(root)
    const staging = join(root, 'screenshots')
    delete env.MINIMAP_E2E_SCREENSHOTS
    if (screenshots) {
      await mkdir(staging)
      env.MINIMAP_E2E_SCREENSHOTS = staging
      return () => copyScreenshots(staging)
    }
    return undefined
  })
}

/** Echte Plattform, nur `claude` ist nachgebaut und liegt vorn im PATH. */
async function prepareReal(root, env) {
  const project = join(root, 'Polarstern')
  await mkdir(project, { recursive: true })
  await mkdir(join(root, 'claude'), { recursive: true })
  await mkdir(join(root, 'profile'), { recursive: true })
  await writeFile(join(root, 'profile', 'environments.json'), JSON.stringify([{ path: project, openedAt: Date.now() }]))
  await writeFile(join(root, 'profile', 'settings.json'), JSON.stringify({ setupAutoOffer: false }))
  const bin = await installFakeClaude(root)
  const pathKey = Object.keys(env).find((name) => name.toUpperCase() === 'PATH') ?? 'PATH'
  env[pathKey] = [bin, env[pathKey]].filter(Boolean).join(delimiter)
  // Unter Linux und macOS sucht die App `claude` über eine Login-Shell. Mit den Profilen
  // des Nutzers stünde dort sein echtes `claude` (etwa aus ~/.local/bin) vor dem
  // nachgebauten (testing/10). Windows kennt keine Login-Shell.
  const home = join(root, 'home')
  if (process.platform !== 'win32') Object.assign(env, emptyLoginHome(home))
  if (process.platform === 'darwin') {
    // /etc/zprofile stellt über path_helper das ältere /usr/bin/git vor das Git des Runners.
    // Nur im Testprofil die ursprüngliche Reihenfolge samt nachgebautem claude wiederherstellen.
    env.MINIMAP_E2E_LOGIN_PATH = env[pathKey]
    await writeFile(join(home, '.zprofile'), 'export PATH="$MINIMAP_E2E_LOGIN_PATH"\n')
  }
  return undefined
}

// Zweite Stufe: echte Plattform. Für die Bilder des README braucht es sie nicht.
if (!screenshots) await runStage('real', prepareReal)

// Messung der Eingabe-Latenz (terminal/62), nur mit `--stage=latenz`: echte Plattform,
// das nachgebaute `claude` gibt jede Taste zurück.
if (only === 'latenz')
  await runStage('latenz', (root, env) => {
    env.MINIMAP_FAKE_CLAUDE_ECHO = '1'
    return prepareReal(root, env)
  })

// Dritte Stufe: Sprache ohne MINIMAP_LANGUAGE, gewählt im Menü und nach dem Neustart noch da.
// Vierte Stufe: Start mit MINIMAP_LANGUAGE=en. Beide mit nachgebauter Plattform.
if (!screenshots && !realOnly) {
  await runStage('sprache', async (root, env) => {
    await seedFixtures(root)
    // Diese Stufen beginnen mit gefundenem claude.
    await rm(join(root, 'claude-fehlt'), { force: true })
    delete env.MINIMAP_LANGUAGE
    return undefined
  })
  await runStage('englisch', async (root, env) => {
    await seedFixtures(root)
    await rm(join(root, 'claude-fehlt'), { force: true })
    env.MINIMAP_LANGUAGE = 'en'
    return undefined
  })
}

/**
 * Für `npm run screenshots`: aus dem Profil der ersten Stufe, bevor es gelöscht wird. Mit `--shard`
 * entsteht nur ein Teil der Bilder; dann kopiert jeder Teil seine, und die CI prüft danach, ob alle
 * sechs beisammen sind (`electron-e2e.yml`, Job `screenshots`).
 */
async function copyScreenshots(staging) {
  const files = [
    'startseite.png',
    'session-raster.png',
    'leseansicht.png',
    'neue-session.png',
    'workflow-features.png',
    'workflow-ticket.png'
  ]
  const present = await Promise.all(
    files.map((file) =>
      access(join(staging, file)).then(
        () => file,
        (error) => {
          if (!shard) throw error
          return undefined
        }
      )
    )
  )
  const taken = present.filter((file) => file !== undefined)
  const destination =
    process.env.MINIMAP_SCREENSHOT_OUTPUT_DIR ?? resolve(import.meta.dirname, '../../docs/screenshots')
  await mkdir(destination, { recursive: true })
  await Promise.all(taken.map((file) => copyFile(join(staging, file), join(destination, file))))
  console.log(`README-Screenshots (${taken.length} von ${files.length}): ${destination}`)
}
