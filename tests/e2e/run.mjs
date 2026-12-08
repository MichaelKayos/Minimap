import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { access, copyFile, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { delimiter, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { installFakeClaude } from '../fake-claude/install.mjs'
import { seedFixtures } from './fixtures.mjs'
import { emptyLoginHome } from '../../scripts/lib/login-home.mjs'

const screenshots = process.argv.includes('--screenshots')
// `--real-only`: nur die zweite Stufe, etwa beim Arbeiten an ihr.
const realOnly = process.argv.includes('--real-only')
// `--stage=<name>`: nur diese Stufe (fake, real, sprache, englisch).
const only = process.argv.find((arg) => arg.startsWith('--stage='))?.slice('--stage='.length)

const artifacts = resolve(import.meta.dirname, '../../artifacts/e2e')
await mkdir(artifacts, { recursive: true })
process.env.MINIMAP_E2E_ARTIFACTS = await mkdtemp(join(artifacts, 'run-'))
console.log(`E2E-Protokolle: ${process.env.MINIMAP_E2E_ARTIFACTS}`)
process.env.MINIMAP_E2E_NODE = process.execPath
delete process.env.ELECTRON_RENDERER_URL
// Die Tests prüfen deutsche Texte: Die Sprache des Rechners darf nicht mitspielen.
process.env.MINIMAP_LANGUAGE = 'de'

/** Startet Playwright für eine Stufe in einem eigenen, temporären Testprofil. */
async function runStage(stage, prepare) {
  if (only && only !== stage) return
  const root = await realpath(await mkdtemp(join(tmpdir(), `minimap-e2e-${stage}-`)))
  const env = { ...process.env, MINIMAP_E2E_ROOT: root, MINIMAP_E2E_STAGE: stage, CLAUDE_CONFIG_DIR: join(root, 'claude') }
  try {
    const after = await prepare(root, env)
    const cli = fileURLToPath(import.meta.resolve('@playwright/test/cli'))
    const config = join(import.meta.dirname, 'playwright.config.mjs')
    const worker = spawn(process.execPath, [cli, 'test', '--config', config], { stdio: 'inherit', env })
    const [exitCode, signal] = await once(worker, 'close')

    // Der JSON-Bericht entsteht erst, wenn Playwright samt Abbau der App fertig ist.
    const { stats } = JSON.parse(await readFile(join(root, 'result.json'), 'utf8').catch(() => '{}'))
    const passed = stats?.expected ?? 0
    const failed = (stats?.unexpected ?? 0) + (stats?.flaky ?? 0)
    if (exitCode !== 0 || passed < 1 || failed !== 0) {
      throw new Error(`E2E (${stage}) fehlgeschlagen (${passed} Fälle bestanden, ${failed} fehlgeschlagen, ${signal ?? `Exit-Code ${exitCode}`}).`)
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

// Zweite Stufe: echte Plattform, nur `claude` ist nachgebaut und liegt vorn im PATH.
// Für die Bilder des README braucht es sie nicht.
if (!screenshots) await runStage('real', async (root, env) => {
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

/** Für `npm run screenshots`: aus dem Profil der ersten Stufe, bevor es gelöscht wird. */
async function copyScreenshots(staging) {
  const files = ['startseite.png', 'session-raster.png', 'leseansicht.png', 'neue-session.png', 'workflow-features.png', 'workflow-ticket.png']
  await Promise.all(files.map((file) => access(join(staging, file))))
  const destination = process.env.MINIMAP_SCREENSHOT_OUTPUT_DIR
    ?? resolve(import.meta.dirname, '../../docs/screenshots')
  await mkdir(destination, { recursive: true })
  await Promise.all(files.map((file) => copyFile(join(staging, file), join(destination, file))))
  console.log(`README-Screenshots: ${destination}`)
}
