import { randomUUID } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, it, expect } from 'vitest'
import { builder, item, reviewer, useInteropApp } from './interoperability.testutil'

describe('Windows-Matrix der Inbox-Wege mit isoliertem Profil', { timeout: 120000 }, () => {
  const inbox = useInteropApp()

  it('zeigt direkte Markdown-Dateien im Postfach und trennt sie von bestätigten Publikationen', async () => {
    const { app, root } = inbox
    const thread = await app.publish([reviewer, builder], 'Einrichtung')
    const folder = join(root, '.minimap', 'chats', thread)
    const source = (await readdir(folder)).find((file) => file !== 'thread.md')!
    const text = await readFile(join(folder, source), 'utf8')
    const id = randomUUID()
    const direct = text.replaceAll(source.slice(0, -3), id).replace('Einrichtung', 'Direkte Nachricht')
    await writeFile(join(folder, id + '.md'), direct)
    expect(await app.letter('Direkte Nachricht')).toMatchObject({ message_id: id, state: 'passive', origin: 'local' })
    expect(await app.letter('Einrichtung')).toMatchObject({ origin: 'verified' })
    await writeFile(join(folder, source), text.replace('Einrichtung', 'Geänderter Inhalt'))
    expect(await app.letter('Geänderter Inhalt')).toMatchObject({ origin: 'unknown' })
    expect(await app.claims.list(root, builder)).toEqual({ value: [] })
    expect(app.starts).toHaveLength(0)
  })

  it('liefert vom Menschen an das Postfach und nimmt denselben Anspruch nach Verbindungsverlust wieder auf', async () => {
    const { app } = inbox
    await app.publish([builder], 'Bitte melden')
    const request = await app.letter('Bitte melden')
    const delivery_id = request['delivery_id']
    const reserve = { delivery_id, expected_revision: request['revision'], idempotency_key: 'reservieren' }
    const claim = item(await app.call('claim_delivery', reserve))
    app.disconnect()
    const next = await app.connect()
    expect(item(await next('claim_delivery', reserve))).toEqual(claim)
    const receipt = { delivery_id, claim_id: claim['claim_id'], phase: 'started', idempotency_key: 'beginn' }
    expect(item(await next('acknowledge', receipt))).toMatchObject({ state: 'running' })
    app.disconnect()
    const finish = await app.connect()
    expect(item(await finish('acknowledge', receipt))).toMatchObject({ state: 'running' })
    const result = {
      parent_id: request['message_id'],
      claim_id: claim['claim_id'],
      body: 'Gemeldet',
      idempotency_key: 'ergebnis'
    }
    const answer = item(await finish('reply', result))
    expect(item(await finish('reply', result))).toEqual(answer)
    const done = { ...receipt, phase: 'completed', result_id: answer['message_id'], idempotency_key: 'abschluss' }
    expect(item(await finish('acknowledge', done))).toMatchObject({ state: 'completed' })
    expect((await app.inventory()).threads[0]!.messages.map((m) => m.body)).toEqual(['Bitte melden', 'Gemeldet'])
    expect(app.starts).toHaveLength(0)
  })
})
