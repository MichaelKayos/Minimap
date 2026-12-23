import { expect, it } from 'vitest'
import { storageClient } from '@src/main/ports/session-storage'

it('übersetzt abgebrochene Anfragen und prüft fremde Antworten', async () => {
  const store = storageClient(async (request) => {
    if (request.op === 'page') throw Error('Verbindung verloren')
    if (request.op === 'migrated') return { reason: 'unbekannt' }
    return { reason: 'busy' }
  })
  expect(await store.page()).toEqual({ reason: 'storage' })
  expect(await store.migrated()).toEqual({ reason: 'corrupt' })
  expect(await store.commit([])).toEqual({ reason: 'busy' })
})
