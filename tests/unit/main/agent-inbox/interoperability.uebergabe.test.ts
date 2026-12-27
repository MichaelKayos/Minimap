import { describe, it, expect, vi } from 'vitest'
import { builder, item, reviewer, useInteropApp } from './interoperability.testutil'

describe('Windows-Matrix der Inbox-Wege mit isoliertem Profil', { timeout: 120000 }, () => {
  const inbox = useInteropApp()

  it.each([false, true])(
    'führt eine verwaltete Übergabe über das externe Postfach an den Prüfer zurück (Fortsetzung %s)',
    async (continuation) => {
      const { app } = inbox
      const thread = await app.publish([reviewer, builder], 'Start')
      const assignment = await app.publish([reviewer], 'Delegieren', thread, continuation ? 'all' : undefined)
      const engine = await app.observe()
      const state = (messageId: unknown) => engine.snapshot().deliveries.find((d) => d.messageId === messageId)
      await vi.waitFor(() => expect(state(assignment)?.status).toBe('completed'), { timeout: 30000 })
      const task = await app.letter('Artefakt bauen')
      expect(task['origin']).toBe('managed')
      if (continuation) {
        expect(task['continuation']).toBe('all')
        expect(await engine.manage({ action: 'pause', correlationId: assignment })).toEqual({ ok: true })
        await engine.refresh()
        expect(app.starts).toHaveLength(1)
        expect(engine.runningCount()).toBe(0)
      }
      const delivery_id = task['delivery_id']
      const claim = item(
        await app.call('claim_delivery', {
          delivery_id,
          expected_revision: task['revision'],
          idempotency_key: 'nehmen'
        })
      )
      const common = { delivery_id, claim_id: claim['claim_id'] }
      item(await app.call('acknowledge', { ...common, idempotency_key: 'beginn', phase: 'started' }))
      const response = item(
        await app.call('reply', {
          claim_id: claim['claim_id'],
          parent_id: task['message_id'],
          body: 'Artefakt bereit',
          expects_response: !continuation,
          idempotency_key: 'zuruck'
        })
      )
      item(
        await app.call('acknowledge', {
          ...common,
          result_id: response['message_id'],
          idempotency_key: 'ende',
          phase: 'completed'
        })
      )
      await app.observe()
      const reply = state(response['message_id'])
      if (continuation) {
        expect(reply?.status).toBe('queued')
        expect(app.starts).toHaveLength(1)
        expect(await engine.manage({ action: 'resume', correlationId: assignment })).toEqual({ ok: true })
      }
      if (reply?.status === 'awaiting_approval') await engine.control({ id: reply.id, action: 'run' })
      await vi.waitFor(() => expect(state(response['message_id'])?.status).toBe('completed'), { timeout: 30000 })
      await app.observe()
      expect(await app.letter('Ergebnis geprüft')).toMatchObject({ reply_to: response['message_id'] })
      expect(new Set(app.starts).size).toBe(2)
      expect(app.starts).toHaveLength(2)
    }
  )
})
