import { expect, it, vi } from 'vitest'
import { createAzureBacklog } from '@src/main/azure-devops'
import { createBacklogFolder } from '@src/main/azure-devops/backlog-folder'
import { itemOf, nord, open, range, root, setUp } from './backlog.testutil'

it('viele Dateien belegen den Prozess nicht am Stück: Zwischen je zweien kommt anderes dran (azure-devops/03)', async () => {
  const setting = await setUp()
  await setting.fetch()
  for (const id of range(100)) await setting.put(id, setting.text(1).replace('id: 1\n', `id: ${id}\n`))
  let turns = 0
  let reading = true
  const other = (): void => {
    turns++
    if (reading) setImmediate(other)
  }
  setImmediate(other)
  const items = await createBacklogFolder(setting.files).all(root, nord)
  reading = false
  expect(items).toHaveLength(100)
  expect(turns).toBeGreaterThanOrEqual(99)
})

it('wird aus einem Work Item kein Text, bleibt nur seine Datei zurück und ist genannt (azure-devops/03)', async () => {
  const setting = await setUp(range(3).map((id) => itemOf(id)))
  const { sha256OfText } = setting.files.hash
  vi.spyOn(setting.files.hash, 'sha256OfText').mockImplementation((text) => {
    if (text.includes('id: 2\n')) throw new RangeError('zu viel')
    return sha256OfText(text)
  })
  const again = createAzureBacklog({ ...setting.parts })
  expect(await again.fetch(root, { signal: open(), ask: setting.ask })).toEqual({
    value: { incomplete: true, kept: [{ file: '2.md', why: 'not-written' }] }
  })
  expect([...setting.contents().keys()]).toHaveLength(2)
})
