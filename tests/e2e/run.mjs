import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { access, copyFile, mkdir, mkdtemp, readFile, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { seedFixtures } from './fixtures.mjs'

const root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-e2e-')))
try {
  await seedFixtures(root)
  process.env.MINIMAP_E2E_ROOT = root
  process.env.MINIMAP_E2E_NODE = process.execPath
  process.env.CLAUDE_CONFIG_DIR = join(root, 'claude')
  delete process.env.ELECTRON_RENDERER_URL
  // Die Tests prüfen deutsche Texte: Die Sprache des Rechners darf nicht mitspielen.
  process.env.MINIMAP_LANGUAGE = 'de'

  const artifacts = resolve(import.meta.dirname, '../../artifacts/e2e')
  await mkdir(artifacts, { recursive: true })
  process.env.MINIMAP_E2E_ARTIFACTS = await mkdtemp(join(artifacts, 'run-'))
  console.log(`E2E-Protokolle: ${process.env.MINIMAP_E2E_ARTIFACTS}`)

  const screenshots = process.argv.includes('--screenshots')
  const staging = join(root, 'screenshots')
  delete process.env.MINIMAP_E2E_SCREENSHOTS
  if (screenshots) {
    await mkdir(staging)
    process.env.MINIMAP_E2E_SCREENSHOTS = staging
  }

  const cli = fileURLToPath(new URL('../bin/wdio.js', import.meta.resolve('@wdio/cli')))
  const config = join(import.meta.dirname, 'wdio.conf.mjs')
  const worker = spawn(process.execPath, [cli, 'run', config], { stdio: 'inherit' })
  const [exitCode, signal] = await once(worker, 'close')
  if (exitCode !== 0) throw new Error(`WebdriverIO wurde mit ${signal ?? `Exit-Code ${exitCode}`} beendet.`)

  // WDIO muss den Lauf einschließlich Session-Abbau abgeschlossen haben.
  const { exitCode: runCode, passed, failed } = JSON.parse(await readFile(join(root, 'result.json'), 'utf8'))
  if (runCode !== 0 || passed < 1 || failed !== 0) {
    throw new Error(`E2E fehlgeschlagen (${passed} Specs bestanden, ${failed} fehlgeschlagen, Exit-Code ${runCode}).`)
  }
  console.log(`E2E abgeschlossen: ${passed} Specs bestanden.`)

  if (screenshots) {
    const files = ['startseite.png', 'session-raster.png', 'leseansicht.png', 'neue-session.png']
    await Promise.all(files.map((file) => access(join(staging, file))))
    const destination = process.env.MINIMAP_SCREENSHOT_OUTPUT_DIR
      ?? resolve(import.meta.dirname, '../../docs/screenshots')
    await mkdir(destination, { recursive: true })
    await Promise.all(files.map((file) => copyFile(join(staging, file), join(destination, file))))
    console.log(`README-Screenshots: ${destination}`)
  }
} finally {
  await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
