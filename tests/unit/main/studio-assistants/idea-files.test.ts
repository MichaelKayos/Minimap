import { it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { memoryFiles } from '@tests/fakes/memory-files'
import { absolutePath } from '@src/shared/brands'
import { ideaGuidanceHash, ideaHistory, previousIdea, saveIdea } from '@src/main/studio-assistants/idea-files'
import { placeTokenBlock } from '@src/shared/studio/token-block'
import { readFile } from 'node:fs/promises'

let root: ReturnType<typeof absolutePath>
beforeEach(async () => {
  root = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-idee-'))))
})
afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})
const first = '1cbd9d1c-d96d-4c8f-a691-44cc6fb8b962'
const next = '410e3861-b26c-4c1f-84ca-b5dbc1e24a99'
const request = { idea: 'Notiz merken', research: true, designSystem: null }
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

it('liest ältere Fassungen ohne Designsystem und speichert die Wahl mit (design-systems/11)', async () => {
  const files = environmentFiles
  const chosen = { ...request, designSystem: 'ds-01m9ka00000000000a' }
  expect(await saveIdea(files, root, first, chosen, html, current)).toMatchObject({ designSystem: chosen.designSystem })
  const old = {
    version: {
      id: next,
      idea: request.idea,
      createdAt: new Date().toISOString(),
      path: `.minimap/studio/ideas/${next}/index.html`
    },
    digest: 'x'
  }
  await mkdir(join(root, '.minimap/studio/ideas', next), { recursive: true })
  await writeFile(join(root, '.minimap/studio/ideas', next, 'version.json'), JSON.stringify(old))
  await writeFile(join(root, '.minimap/studio/ideas', next, 'index.html'), html)
  const history = await ideaHistory(files, root)
  expect(history).toEqual({ versions: expect.arrayContaining([old.version]) })
  expect('versions' in history && history.versions.find(({ id }) => id === next)).not.toHaveProperty('designSystem')
})

it('merkt den Hash der Leitlinien, mit denen die Fassung entstand, nur für ihr Designsystem (D38)', async () => {
  const files = environmentFiles
  const chosen = { ...request, designSystem: 'ds-01m9ka00000000000a' }
  const saved = await saveIdea(files, root, first, chosen, html, current, 'hash-beim-erzeugen')
  expect(saved).not.toHaveProperty('guidanceHash')
  const path = `${folder}/index.html`
  expect(await ideaGuidanceHash(files, root, path, chosen.designSystem)).toBe('hash-beim-erzeugen')
  expect(await ideaGuidanceHash(files, root, path, 'ds-01m9ka00000000000b')).toBeNull()
  expect(await ideaGuidanceHash(files, root, 'docs/entwurf.html', chosen.designSystem)).toBeNull()
  expect(await saveIdea(files, root, next, chosen, html, current)).toMatchObject({ id: next })
  expect(
    await ideaGuidanceHash(files, root, `.minimap/studio/ideas/${next}/index.html`, chosen.designSystem)
  ).toBeNull()
})

it('ein von Minimap neu geschriebener Token-Block macht den Stand nicht ungültig, jede andere Änderung schon', async () => {
  const files = environmentFiles
  const ds = 'ds-01m9ka00000000000a'
  const page = '<!doctype html>\n<html><head><title>x</title></head><body>Notiz</body></html>\n'
  const linked = placeTokenBlock(page, ds, ':root { --ds-brand: #111111; }\n')
  if ('reason' in linked) throw new Error(linked.reason)
  await saveIdea(files, root, first, { ...request, designSystem: ds }, linked.text, current)
  const file = join(root, folder, 'index.html')
  const rewritten = placeTokenBlock(await readFile(file, 'utf8'), ds, ':root { --ds-brand: #222222; }\n')
  if ('reason' in rewritten) throw new Error(rewritten.reason)
  await writeFile(file, rewritten.text)
  expect(await previousIdea(files, root, update)).toEqual({ html: rewritten.text })
  await writeFile(file, rewritten.text.replace('Notiz', 'Anders'))
  expect(await previousIdea(files, root, update)).toEqual({ reason: 'missing' })
})

it('nimmt den Block auch in einem älteren Stand an, dessen Prüfsumme über den Rohtext lief', async () => {
  const files = environmentFiles
  const linked = placeTokenBlock(html, 'ds-01m9ka00000000000a', ':root {}\n')
  if ('reason' in linked) throw new Error(linked.reason)
  await saveIdea(files, root, first, request, linked.text, current)
  const meta = join(root, folder, 'version.json')
  const saved = JSON.parse(await readFile(meta, 'utf8'))
  await writeFile(meta, JSON.stringify({ ...saved, digest: files.hash.sha256OfText(linked.text) }))
  expect(await previousIdea(files, root, update)).toEqual({ html: linked.text })
})
