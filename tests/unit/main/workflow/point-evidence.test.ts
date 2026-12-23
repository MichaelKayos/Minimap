import { jsonReviews } from '@src/main/adapters/app-data/review-profile'
import { mkdir, mkdtemp, realpath, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { it, expect, afterEach, beforeEach } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { createAppData } from '@src/main/adapters/app-data'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { MAX_TICKET_IMAGE_BYTES, MAX_TICKET_IMAGES } from '@src/shared/workflow/model'
import { createPointEvidence } from '@src/main/workflow/point-evidence'
import { failingAppData } from '@tests/fakes/app-data'

let root: string
const path = '.scratch/a/issues/01-ticket.md'
const next = '.scratch/a/issues/02-ticket.md'
const scope = { path, pointId: 'criterion:0', revision: 'a', target: 'point' as const, anchorKey: 'Eins' }
const png = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10, 1)
const add = (name: string, data: Uint8Array<ArrayBuffer>) => ({ kind: 'add' as const, name, data })
function open() {
  const profile = createAppData((name) => join(root, 'profile', name))
  return createPointEvidence(jsonReviews(profile), environmentFiles, {}, absolutePath(join(root, 'repo')), '.scratch')
}
beforeEach(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-beleg-')))
  await mkdir(join(root, 'profile'))
  await mkdir(join(root, 'repo/.scratch/a/issues'), { recursive: true })
  for (const file of [path, next]) await writeFile(join(root, 'repo', file), '# Auftrag')
})
afterEach(async () => rm(root, { recursive: true, force: true }))
it('schreibt gleichnamige Dateien exklusiv und erhält sie nach Neustart und Entfernen', async () => {
  const store = open()
  const log = new TextEncoder().encode('Prüfung')
  await Promise.all([
    store.change({ ...scope, change: add('a.log', log) }),
    store.change({ ...scope, change: add('a.log', log) })
  ])
  const result = await store.change({ ...scope, change: add('bild.png', png) })
  expect(result).toMatchObject({ entries: [{ files: expect.any(Array) }] })
  if ('reason' in result) return
  const files = result.entries[0]!.files
  expect(files).toHaveLength(3)
  expect(new Set(files.map((f) => f.src)).size).toBe(3)
  const image = files.find((f) => f.mime)!
  expect(image.mime).toBe('image/png')
  expect(files.filter((f) => !f.mime)).toHaveLength(2)
  expect(image.src).toMatch(/^assets\/01-.*\.png$/)
  expect(open().read(path)).toEqual(result)
  expect(await open().asset(path, image.id)).toMatchObject({ data: png })
  expect(await open().asset(next, image.id)).toHaveProperty('reason')
  expect(await store.change({ ...scope, change: { kind: 'remove', id: image.id } })).toMatchObject({
    entries: [{ files: expect.any(Array) }]
  })
  expect(await readFile(join(root, 'repo/.scratch/a/issues', image.src))).toEqual(Buffer.from(png))
  expect(await open().asset(path, image.id)).toHaveProperty('reason')
})
it('trennt Prüfstand, Ticket, Beanstandung und Text ohne Ticketänderung', async () => {
  const store = open()
  for (const change of [{}, { revision: 'b' }, { target: 'objection' as const }, { path: next }])
    await store.change({ ...scope, ...change, change: { kind: 'text', text: 'Befund' } })
  expect(open().read(path)).toMatchObject({ entries: [{ revision: 'a' }, { revision: 'b' }, { target: 'objection' }] })
  expect(open().read(next)).toMatchObject({ entries: [{ text: 'Befund' }] })
  expect(await readFile(join(root, 'repo', path), 'utf8')).toBe('# Auftrag')
})
it('weist Traversal, Verweise und überschrittene Grenzen ab', async () => {
  const store = open()
  for (const name of ['../fremd.log', 'C:\\log.txt', '/tmp/log.txt'])
    expect(await store.change({ ...scope, change: add(name, png) })).toHaveProperty('reason')
  expect(await store.change({ ...scope, path: '../' + path, change: add('x', png) })).toHaveProperty('reason')
  expect(await store.change({ ...scope, change: add('x', new Uint8Array(MAX_TICKET_IMAGE_BYTES + 1)) })).toHaveProperty(
    'reason'
  )
  const elsewhere = join(root, 'elsewhere')
  await mkdir(elsewhere)
  await symlink(elsewhere, join(root, 'repo/.scratch/a/issues/assets'), 'junction')
  expect(await store.change({ ...scope, change: add('x.png', png) })).toHaveProperty('reason')
  expect(await readdir(elsewhere)).toEqual([])
})
it('begrenzt Bilder und verweigert manipulierte Vorschaudaten', async () => {
  const store = open()
  for (let n = 0; n < MAX_TICKET_IMAGES; n++) await store.change({ ...scope, change: add('bild.png', png) })
  expect(await store.change({ ...scope, change: add('bild.png', png) })).toEqual({ reason: 'count' })
  const state = store.read(path)
  if ('reason' in state) return
  const file = state.entries[0]!.files[0]!
  await writeFile(join(root, 'repo/.scratch/a/issues', file.src), '<svg/>')
  expect(await store.asset(path, file.id)).toHaveProperty('reason')
})
it('meldet einen Schreibfehler der Ablage statt Erfolg', async () => {
  const store = createPointEvidence(
    jsonReviews(failingAppData({ write: new Error() })),
    environmentFiles,
    {},
    absolutePath(join(root, 'repo')),
    '.scratch'
  )
  expect(await store.change({ ...scope, change: { kind: 'text', text: 'Eintrag' } })).toEqual({ reason: 'failed' })
})
