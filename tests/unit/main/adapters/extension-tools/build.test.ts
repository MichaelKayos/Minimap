/**
 * `build_extension` ohne die Fuse `runAsNode` (Spec-Review P1-9): Der Bau startet `vite build` aus `node_modules` des
 * Ordners mit dem Node des Systems aus `PATH`, das der Nutzer für `npm install` ohnehin braucht, nie mit dem
 * Programm der App als Node (`ELECTRON_RUN_AS_NODE`). Ohne Node sagt das Werkzeug `node-missing`.
 */
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { build } from '@src/main/adapters/extension-tools/offline'

let root: string
let folder: string

/** Ein Ersatz für vite: schreibt die Bündel des Manifests und meldet, unter welchem Programm er lief. */
const FAKE_VITE = `const fs = require('node:fs')
fs.mkdirSync('dist', { recursive: true })
for (const file of ['renderer.js', 'main.js']) fs.writeFileSync('dist/' + file, '')
console.log('electron=' + (process.versions.electron ?? 'nein') + ' run-as-node=' + (process.env.ELECTRON_RUN_AS_NODE ?? 'nein'))
`

beforeEach(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-ext-build-')))
  folder = join(root, 'projekt', '.minimap', 'extensions', 'kosten')
  await mkdir(join(folder, 'node_modules', 'vite', 'bin'), { recursive: true })
  const manifest = JSON.parse(await readFile(resolve('packages/extension-api/template/extension.json'), 'utf8'))
  await writeFile(join(folder, 'extension.json'), JSON.stringify({ ...manifest, id: 'kosten' }))
  await writeFile(join(folder, 'node_modules', 'vite', 'package.json'), '{ "type": "commonjs" }')
  await writeFile(join(folder, 'node_modules', 'vite', 'bin', 'vite.js'), FAKE_VITE)
})

afterEach(() => rm(root, { recursive: true, force: true }))

describe('build_extension ohne runAsNode (Spec-Review P1-9)', () => {
  it('startet vite mit `node` aus PATH, im Ordner der Erweiterung', async () => {
    const calls: unknown[] = []
    const answer = await build(folder, async (command, args, cwd) => {
      calls.push({ command, args, cwd })
      await mkdir(join(cwd, 'dist'))
      for (const file of ['renderer.js', 'main.js']) await writeFile(join(cwd, 'dist', file), '')
      return { code: 0, output: '' }
    })
    expect(calls).toEqual([
      { command: 'node', args: [join(folder, 'node_modules', 'vite', 'bin', 'vite.js'), 'build'], cwd: folder }
    ])
    expect(answer).toMatchObject({ ok: true, result: { built: ['dist/renderer.js', 'dist/main.js'] } })
  })

  it('der echte Bau läuft unter Node, nicht unter Electron als Node', async () => {
    const answer = await build(folder)
    expect(answer).toMatchObject({
      ok: true,
      result: { output: expect.stringContaining('electron=nein run-as-node=nein') }
    })
  }, 15_000)

  it('ohne Node in PATH: node-missing, und es wird nichts gebaut', async () => {
    const path = process.env['PATH']
    process.env['PATH'] = join(root, 'leer')
    try {
      expect(await build(folder)).toEqual({ reason: 'node-missing' })
    } finally {
      process.env['PATH'] = path
    }
    await expect(readFile(join(folder, 'dist', 'main.js'))).rejects.toThrow()
  }, 15_000)
})
