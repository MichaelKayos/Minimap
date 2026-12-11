import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { access, copyFile, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { delimiter, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { installFakeClaude } from '../fake-claude/install.mjs'
import { seedFixtures } from './fixtures/fixtures.mjs'
import { emptyLoginHome } from '../../scripts/lib/login-home.mjs'

const screenshots = process.argv.includes('--screenshots')
// `--real-only`: nur die zweite Stufe, etwa beim Arbeiten an ihr.
const realOnly = process.argv.includes('--real-only')
// `--stage=<name>`: nur diese Stufe (fake, real, sprache, englisch, latenz; latenz nur so).
const only = process.argv.find((arg) => arg.startsWith('--stage='))?.slice('--stage='.length)
// `--shard=<i>/<n>`: nur der i-te von n Teilen der Fälle (Playwright `--shard`), damit die CI die
// Stufe auf parallele Jobs verteilt und keiner das Joblimit erreicht. Nur mit einer Stufe.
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
const shardCount = shardParts ? Number(shardParts[2]) : 1

const artifacts = resolve(import.meta.dirname, '../../artifacts/e2e')
await mkdir(artifacts, { recursive: true })
process.env.MINIMAP_E2E_ARTIFACTS = await mkdtemp(join(artifacts, 'run-'))
console.log(`E2E-Protokolle: ${process.env.MINIMAP_E2E_ARTIFACTS}`)
process.env.MINIMAP_E2E_NODE = process.execPath
delete process.env.ELECTRON_RENDERER_URL
// Die Tests prüfen deutsche Texte: Die Sprache des Rechners darf nicht mitspielen.
process.env.MINIMAP_LANGUAGE = 'de'

/**
 * Unter Linux läuft jede Stufe auf einer eigenen, virtuellen Anzeige (`xvfb-run`), wenn es
 * installiert ist: Auf dem echten Bildschirm bekommt ein offenes Fenster keine Bilder mehr,
 * sobald der Bildschirm ausgeht oder gesperrt wird, und die Fälle laufen in Zeitüberschreitungen
 * (technik/94). `MINIMAP_E2E_DISPLAY=host` nimmt den echten Bildschirm, etwa zum Zusehen.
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
    // Ohne xvfb-run öffneten die Fenster auf dem Bildschirm des Entwicklers und nähmen ihm den Fokus (technik/162).
    console.error(
      'xvfb-run fehlt: Die E2E-Fenster würden auf Ihrem Bildschirm erscheinen und den Fokus nehmen.\n' +
        '  Installieren: sudo apt install xvfb (Debian, Ubuntu), sudo dnf install xorg-x11-server-Xvfb (Fedora).\n' +
        '  Oder bewusst sichtbar laufen: MINIMAP_E2E_DISPLAY=host npm run test:e2e'
    )
    process.exit(1)
  }
}

/**
 * Mindestzahl bestandener Fälle je Stufe: Ein Lauf, der kaum etwas findet (falscher Filter, Specs
 * verschoben), gilt nicht als Erfolg. Bewusst unter dem Ist (Fake ~100, Real 4, davon einer nur
 * unter Windows), damit einzelne Fälle dazukommen oder wegfallen dürfen.
 */
const minimumPassed = { fake: 80, real: 2, sprache: 1, englisch: 1 }
/**
 * Mit MINIMAP_E2E_GREP läuft absichtlich nur ein Teil; dann genügt ein bestandener Fall.
 * Ein Teil von `--shard` trägt seinen Anteil an der Mindestzahl.
 */
const minimumFor = (stage) =>
  process.env.MINIMAP_E2E_GREP ? 1 : Math.max(1, Math.floor((minimumPassed[stage] ?? 1) / shardCount))

/** Startet Playwright für eine Stufe in einem eigenen, temporären Testprofil. */
async function runStage(stage, prepare) {
  if (only && only !== stage) return
  const root = await realpath(await mkdtemp(join(tmpdir(), `minimap-e2e-${stage}-`)))
  // Hierhin schreibt harness.mjs, was der Hauptprozess schickte und nicht zum Vertrag passte (technik/171).
  const mismatches = join(root, 'contract-mismatches.log')
  const env = {
    ...process.env,
    MINIMAP_E2E_ROOT: root,
    MINIMAP_E2E_MISMATCHES: mismatches,
    MINIMAP_E2E_STAGE: stage,
    CLAUDE_CONFIG_DIR: join(root, 'claude')
  }
  try {
    const after = await prepare(root, env)
    const cli = fileURLToPath(import.meta.resolve('@playwright/test/cli'))
    const config = join(import.meta.dirname, 'playwright.config.mjs')
    const command = [process.execPath, cli, 'test', '--config', config, ...(shard ? ['--shard', shard] : [])]
    const [file, ...args] = display ? [...display, ...command] : command
    if (file === undefined) throw new Error('Kein Programm zum Starten der Suite.')
    const worker = spawn(file, args, { stdio: 'inherit', env })
    const [exitCode, signal] = await once(worker, 'close')

    // Der JSON-Bericht entsteht erst, wenn Playwright samt Abbau der App fertig ist.
    const { stats } = JSON.parse(await readFile(join(root, 'result.json'), 'utf8').catch(() => '{}'))
    const passed = stats?.expected ?? 0
    const failed = (stats?.unexpected ?? 0) + (stats?.flaky ?? 0)
    const mismatched = (await readFile(mismatches, 'utf8').catch(() => '')).trim()
    if (mismatched) {
      await copyFile(mismatches, join(process.env.MINIMAP_E2E_ARTIFACTS ?? root, `${stage}-contract-mismatches.log`))
      throw new Error(
        `E2E (${stage}) fehlgeschlagen: Der Hauptprozess schickte, was nicht zum Vertrag passt:\n${mismatched}`
      )
    }
    if (exitCode !== 0 || passed < minimumFor(stage) || failed !== 0) {
      throw new Error(
        `E2E (${stage}) fehlgeschlagen (${passed} Fälle bestanden, mindestens ${minimumFor(stage)} erwartet, ${failed} fehlgeschlagen, ${signal ?? `Exit-Code ${exitCode}`}).`
      )
    }
    console.log(`E2E (${stage}) abgeschlossen: ${passed} Fälle bestanden, ${stats.skipped} übersprungen.`)
    await after?.()
  } finally {
    await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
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
  // nachgebauten (technik/46). Windows kennt keine Login-Shell.
  if (process.platform !== 'win32') Object.assign(env, emptyLoginHome(join(root, 'home')))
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
