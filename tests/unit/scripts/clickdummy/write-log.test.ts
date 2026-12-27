// Das Protokoll der Schreibzugriffe (user-interface/15): Was die Oberfläche über den falschen Transport ändern würde, mit
// Kanal und Nutzlast, bei Dateien mit Pfad und Inhalt. Was nur liest (`reads: true` im Vertrag), steht nicht darin.
import { describe, expect, it } from 'vitest'
import { contract } from '@src/shared/contract'
import { createApi } from '@src/shared/contract/client'
import { createFakeTransport } from '@tests/support/fake-transport'
import { logWrites, type WriteEntry } from '@clickdummy/write-log'

function setup() {
  const fake = createFakeTransport()
  const log: WriteEntry[] = []
  const transport = logWrites(fake.transport, (entry) => log.push(entry))
  return { fake, log, api: createApi(transport), transport }
}

describe('logWrites', () => {
  it('nimmt eine schreibende Anfrage für eine Datei mit Kanal, Pfad und Inhalt auf', async () => {
    const { fake, log, api } = setup()
    fake.answer(contract.preview.save, () => ({ ok: true, hash: 'neu' }))

    await api.preview.save({ path: 'docs/plan.md', text: '# Plan\n', expectedHash: null, overwrite: false })

    expect(log).toEqual([
      expect.objectContaining({ channel: 'preview.save', path: 'docs/plan.md', content: '# Plan\n' })
    ])
  })

  it('nimmt eine schreibende Anfrage ohne Datei mit ihrer Nutzlast auf', async () => {
    const { log, api } = setup()

    await api.environments.forget('/beispiel/hafen')

    expect(log).toEqual([{ channel: 'environments.forget', payload: '/beispiel/hafen' }])
  })

  it('übergeht, was nur liest', async () => {
    const { log, api } = setup()

    await api.environments.recent()
    await api.environments.open('/beispiel/hafen')

    expect(log).toEqual([])
  })

  it('reicht Anfrage und Ergebnis unverändert durch', async () => {
    const { fake, api } = setup()
    fake.answer(contract.environments.recent, () => [{ name: 'Hafen', path: '/beispiel/hafen', openedAt: 1 }])

    expect(await api.environments.recent()).toEqual([{ name: 'Hafen', path: '/beispiel/hafen', openedAt: 1 }])
  })

  it('nimmt auch eine schreibende Nachricht auf', () => {
    const { log, transport } = setup()

    transport.send(contract.workflow.forgetLink.channel, { sessionId: 'sitzung-1' })

    expect(log).toEqual([{ channel: 'workflow.forget-link', payload: { sessionId: 'sitzung-1' } }])
  })
})
