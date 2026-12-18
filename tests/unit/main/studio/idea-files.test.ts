import { it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { memoryFiles } from '@tests/fakes/memory-files'
import { absolutePath } from '@src/shared/brands'
import { ideaHistory, previousIdea, saveIdea } from '@src/main/studio/idea-files'

let root: ReturnType<typeof absolutePath>
beforeEach(async () => {
  root = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-idee-'))))
})
afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})
const first = '1cbd9d1c-d96d-4c8f-a691-44cc6fb8b962'
const next = '410e3861-b26c-4c1f-84ca-b5dbc1e24a99'
const request = { idea: 'Notiz merken', research: true }
const update = { ...request, feedback: 'Beim Wechsel merken', parent: first }
const html = '<html>Notiz</html>'
const folder = '.minimap/studio/ideas/' + first
const current = () => true

it('speichert getrennte spielbare Stände und ordnet die Rückmeldung ihrem Ausgangsstand zu', async () => {
  const files = environmentFiles
  expect(await ideaHistory(files, root)).toEqual({ versions: [] })
  expect(await previousIdea(files, root, request)).toEqual({})
  expect(await previousIdea(files, root, update)).toEqual({ reason: 'missing' })
  const one = await saveIdea(files, root, first, request, html, current)
  expect(one).toMatchObject({ idea: request.idea, path: folder + '/index.html' })
  const two = await saveIdea(files, root, next, update, '<html>Andere Notiz</html>', current)
  expect(two).toMatchObject({ parent: first, feedback: update.feedback })
  expect(await saveIdea(files, root, first, request, 'Ersatz', current)).toEqual({ reason: 'storage' })
  expect(await previousIdea(files, root, update)).toEqual({ html })
  expect(await previousIdea(files, root, { ...update, parent: next })).toEqual({ html: '<html>Andere Notiz</html>' })
  const history = await ideaHistory(files, root)
  expect(history).toEqual({ versions: expect.arrayContaining([one, two]) })
})

it('schickt keinen zwischenzeitlich ausgetauschten Entwurf an das Modell', async () => {
  const files = environmentFiles
  await saveIdea(files, root, first, request, html, current)
  await writeFile(join(root, folder, 'index.html'), 'ausgetauscht')
  expect(await previousIdea(files, root, update)).toEqual({ reason: 'missing' })
})

it('ignoriert falsche Pfade und unvollständige Einträge im Verlauf', async () => {
  const files = memoryFiles({
    [folder + '/version.json']: JSON.stringify({
      version: {
        id: first,
        idea: request.idea,
        createdAt: new Date().toISOString(),
        path: '.minimap/studio/ideas/' + next + '/index.html'
      },
      digest: 'x'
    }),
    ['.minimap/studio/ideas/' + next + '/version.json']: '{'
  })
  expect(await ideaHistory(files, root)).toEqual({ versions: [] })
  expect(await previousIdea(files, root, update)).toEqual({ reason: 'missing' })
})

it('veröffentlicht nach Abbruch oder Schreibfehler keinen halbfertigen Stand', async () => {
  const files = { ...environmentFiles }
  expect(await saveIdea(files, root, first, request, html, () => false)).toEqual({ reason: 'cancelled' })
  vi.spyOn(files, 'createExclusive').mockResolvedValueOnce({ reason: 'no-space' })
  expect(await saveIdea(files, root, next, request, html, current)).toEqual({ reason: 'storage' })
  expect(await ideaHistory(files, root)).toEqual({ versions: [] })
})

it('räumt bei Widerruf zwischen Seite und Metadaten nur die selbst geschriebene Seite auf', async () => {
  const files = { ...environmentFiles }
  let allowed = true
  const create = files.createExclusive
  vi.spyOn(files, 'createExclusive').mockImplementationOnce(async (...args) => {
    const result = await create(...args)
    allowed = false
    return result
  })
  expect(await saveIdea(files, root, first, request, html, () => allowed)).toEqual({ reason: 'cancelled' })
  expect(await ideaHistory(files, root)).toEqual({ versions: [] })
  expect(await previousIdea(files, root, update)).toEqual({ reason: 'missing' })
})
