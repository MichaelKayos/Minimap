/** Welche Dateien und Work Items zur Verbindung gehören, wenn Datei und Dienst das Projekt verschieden nennen (azure-devops/02). */
import { expect, it } from 'vitest'
import { connectionText } from '@src/shared/azure-devops/connection'
import { entryPath } from '@src/shared/brands'
import { complete, itemOf, nord, open, root, setUp, type Setting } from './backlog.testutil'

const guid = { ...nord, project: '6ce954b1-ce1f-45d1-b94d-e6bf2464ba2c' }
const closed = { state: 'Closed' }

/** Das Team teilt eine Datei, die das Projekt mit seiner Kennung nennt. */
async function byGuid(): Promise<Setting> {
  const setting = await setUp()
  await setting.connections.disconnect(root, nord)
  const file = entryPath('.minimap/azure-devops/connection.json')
  await setting.files.update(root, file, () => connectionText(guid), { expect: 'absent' })
  setting.azure.project.mockResolvedValue({ value: { id: guid.project, name: nord.project } })
  await setting.connections.connect(root, guid, open())
  await setting.fetch()
  return setting
}

it('nennt die Datei das Projekt mit seiner Kennung, verschwindet Erledigtes trotzdem', async () => {
  const setting = await byGuid()
  setting.service.items = [itemOf(1), itemOf(2, closed)]
  expect(await setting.fetch()).toEqual(complete)
  expect([...setting.contents().keys()]).toHaveLength(1)
  // An den Dienst geht weiter nur, was in der Datei steht.
  expect(setting.azure.workItemStandings.mock.calls[0]?.[0]).toEqual(guid)
})

it('heißt das Projekt im Dienst inzwischen anders, bleibt die Datei: Unklar heißt nicht erledigt', async () => {
  const setting = await byGuid()
  setting.data.spoil((entry) => ({ ...entry, connection: { ...guid, name: 'Früherer Name' } }))
  setting.service.items = [itemOf(1), itemOf(2, closed)]
  expect(await setting.fetch()).toEqual({ value: { incomplete: false, kept: [{ file: '2.md', why: 'unseen' }] } })
  expect([...setting.contents().keys()]).toHaveLength(2)
})

it('ändert ein Pull nur die Schreibweise der Verbindung, gehören die Dateien weiter dazu', async () => {
  const setting = await setUp()
  await setting.fetch()
  const file = entryPath('.minimap/azure-devops/connection.json')
  await setting.files.update(root, file, () => connectionText({ organization: 'Nordlicht', project: 'nordlicht app' }))
  expect(await setting.backlog.items(root)).toHaveLength(2)
  expect(await setting.fetch()).toEqual(complete)
})
