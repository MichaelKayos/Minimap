import { Launcher } from '@wdio/cli'
import { access, copyFile, mkdir, mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { seedFixtures } from './fixtures.mjs'

const root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-e2e-')))
let exitCode
try {
  await seedFixtures(root)
  process.env.MINIMAP_E2E_ROOT = root
  process.env.CLAUDE_CONFIG_DIR = join(root, 'claude')
  delete process.env.ELECTRON_RENDERER_URL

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

  const launcher = new Launcher(join(import.meta.dirname, 'wdio.conf.mjs'))
  exitCode = await launcher.run()
  if (exitCode === 0 && screenshots) {
    const files = ['startseite.png', 'session-raster.png', 'leseansicht.png', 'neue-session.png']
    await Promise.all(files.map((file) => access(join(staging, file))))
    const destination = resolve(import.meta.dirname, '../../docs/screenshots')
    await mkdir(destination, { recursive: true })
    await Promise.all(files.map((file) => copyFile(join(staging, file), join(destination, file))))
    console.log(`README-Screenshots: ${destination}`)
  }
} finally {
  await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
process.exitCode = exitCode
