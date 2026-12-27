import { execFile } from 'node:child_process'
import { mkdtemp, rm, readFile, mkdir } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { promisify } from 'node:util'
import electron from 'electron'
import { build } from 'electron-vite'
import { afterAll, beforeAll, describe, it } from 'vitest'
import { skipAllIf } from '@tests/support/skip'
import { windowsCases } from '@tests/pty/windows-cases'

// Ein Bau nur des Hauptprozesses mit seinem echten ?modulePath, ohne App-Fenster.
// Alle Fälle nacheinander in derselben Electron-Instanz, je Fall ein eigener Arbeitsordner.
const suite = describe('PtyPort-Konformität: ConPTY unter Windows', () => {
  const skipped = skipAllIf(process.platform !== 'win32', 'nur unter Windows: echtes ConPTY in Electron')
  let directory: string
  beforeAll(async () => {
    if (skipped) return
    await mkdir('artifacts', { recursive: true })
    directory = await mkdtemp(resolve('artifacts/pty-'))
    await build({
      configFile: resolve('tests/pty/electron.vite.config.ts'),
      build: { outDir: directory },
      ignoreConfigWarning: true
    })
    const entry = join(directory, 'main', 'index.js')
    const selected = suite.tasks.flatMap((task, index) => (task.mode === 'run' ? [String(index)] : []))
    const args = ['--user-data-dir=' + join(directory, 'profile'), entry, process.execPath, ...selected]
    await promisify(execFile)(String(electron), args, { windowsHide: true, timeout: 500_000 })
  }, 520_000)

  afterAll(async () => {
    if (directory) await rm(directory, { recursive: true, force: true, maxRetries: 5 })
  })

  for (const [index, test] of windowsCases.entries()) {
    it(test.name, async () => {
      const result = await readFile(join(directory, String(index)), 'utf8')
      if (result !== 'ok') throw new Error(result)
    })
  }
})
