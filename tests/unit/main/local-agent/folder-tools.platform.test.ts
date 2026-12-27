/**
 * Die Ordnerwerkzeuge eines Agenten-Turns gegen echte Ordner, den Node-Adapter des Datei-Ports und echtes ripgrep
 * (agent-inbox/17): dieselben Fähigkeiten wie Read, Glob und Grep, und nie etwas außerhalb des Arbeitsordners.
 */
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { ripgrepFolderSearch } from '@src/main/adapters/ripgrep/folder-search'
import { createToolRegistry, folderTools } from '@src/main/local-agent'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
)
const registry = createToolRegistry(folderTools({ files: environmentFiles, search: ripgrepFolderSearch }))
let root: string
let folder: AbsolutePath

const call = async (name: string, input: unknown): Promise<unknown> => {
  const step = await registry.call(name, input, { folder })
  return step.kind === 'result' ? step.result : step.kind
}
const kind = process.platform === 'win32' ? 'junction' : 'dir'

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-folder-tools-')))
  folder = absolutePath(join(root, 'arbeit'))
  for (const path of ['src/tief', 'node_modules/paket', '.git', 'gebaut'])
    await mkdir(join(folder, path), { recursive: true })
  await mkdir(join(root, 'draussen'))
  const files = {
    '.gitignore': 'gebaut/\nnode_modules/\n',
    'src/a.ts': 'const Nadel = 1\nconst nadeln = 22\n',
    'src/tief/b.json': '{"nadel": true}\n',
    'gebaut/a.ts': 'const Nadel = 3\n',
    'node_modules/paket/index.ts': 'Nadel\n',
    '.git/config.ts': 'Nadel\n',
    'bild.png': PNG,
    '../draussen/geheim.ts': 'Nadel draußen\n',
    '../draussen/bild.png': PNG
  }
  for (const [path, content] of Object.entries(files)) await writeFile(join(folder, path), content)
  await symlink(join(root, 'draussen'), join(folder, 'raus'), kind)
  await symlink(join(folder, 'src'), join(folder, 'quelle'), kind)
})
afterAll(() => rm(root, { recursive: true, force: true, maxRetries: 20, retryDelay: 50 }))

it('bietet nur lesende Werkzeuge ohne Freigabe an', () => {
  expect(registry.list().map(({ name, approval }) => [name, approval])).toEqual(
    ['read_file', 'list_dir', 'find_files', 'grep', 'view_image'].map((name) => [name, 'none'])
  )
})

it('liest bis 2000 Zeilen auf einmal', async () => {
  await writeFile(join(folder, 'lang.txt'), Array.from({ length: 2100 }, (_, index) => `z${index + 1}`).join('\n'))
  const { text } = (await call('read_file', { path: 'lang.txt' })) as { text: string }
  expect(text.split('\n').slice(1998)).toEqual(['1999\tz1999', '2000\tz2000', expect.stringContaining('offset=2001')])
  await rm(join(folder, 'lang.txt'))
})

it('findet Dateien nach Muster, auch ausgeschlossene, ohne .git und node_modules', async () => {
  expect(await call('find_files', { pattern: '**/*.ts' })).toEqual({ text: 'gebaut/a.ts\nsrc/a.ts' })
  expect(await call('find_files', { pattern: '*.{json,png}' })).toEqual({ text: 'bild.png\nsrc/tief/b.json' })
  expect(await call('find_files', { pattern: '*.ts', path: 'node_modules' })).toEqual({
    text: 'node_modules/paket/index.ts'
  })
  expect(await call('find_files', { pattern: '*.json', path: 'quelle' })).toEqual({ text: 'quelle/tief/b.json' })
  expect(await call('find_files', { pattern: '*.rs' })).toEqual({ text: 'No matches.' })
})

it('sucht mit regulärem Ausdruck, Muster und Schreibung; .gitignore gilt', async () => {
  expect(await call('grep', { pattern: 'Nadel\\s*=' })).toEqual({ text: 'src/a.ts:1: const Nadel = 1' })
  expect(await call('grep', { pattern: '^\\W*nadel', ignore_case: true, glob: '*.json' })).toEqual({
    text: 'src/tief/b.json:1: {"nadel": true}'
  })
  expect(await call('grep', { pattern: 'Nadel', path: 'gebaut' })).toEqual({ text: 'gebaut/a.ts:1: const Nadel = 3' })
})

it('nennt ein falsches Muster beim Grund', async () => {
  expect(await call('grep', { pattern: '(' })).toEqual({ reason: 'invalid-input' })
  expect(await call('find_files', { pattern: '{a' })).toEqual({ reason: 'invalid-input' })
})

it('ein Muster holt die Ausnahmen nicht zurück und verlässt den Ordner nicht', async () => {
  expect(await call('find_files', { pattern: '.git/**' })).toEqual({ text: 'No matches.' })
  expect(await call('find_files', { pattern: '../draussen/*' })).toEqual({ text: 'No matches.' })
  expect(await call('find_files', { pattern: '--no-config' })).toEqual({ text: 'No matches.' })
  expect(await call('grep', { pattern: '--files' })).toEqual({ text: 'No matches.' })
})

it('zeigt ein Bild und nennt eine andere Datei kein Bild', async () => {
  expect(await call('view_image', { path: 'bild.png' })).toEqual({
    text: 'bild.png',
    images: [{ mimeType: 'image/png', data: PNG.toString('base64') }]
  })
  expect(await call('view_image', { path: 'src/a.ts' })).toEqual({ reason: 'not-an-image' })
})

it.each([
  ['read_file', { path: '../draussen/geheim.ts' }],
  ['read_file', { path: 'raus/geheim.ts' }],
  ['list_dir', { path: 'raus' }],
  ['find_files', { pattern: '*', path: 'raus' }],
  ['find_files', { pattern: '*', path: '..' }],
  ['grep', { pattern: 'Nadel', path: 'raus' }],
  ['grep', { pattern: 'Nadel', path: '/etc' }],
  ['view_image', { path: 'raus/bild.png' }]
])('%s %o weist draußen ab', async (name, input) => {
  expect(await call(name, input)).toEqual({ reason: 'outside' })
})
