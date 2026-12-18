import { describe, it, expect, vi } from 'vitest'
import { isRecord } from '@src/shared/util/as-object'
import { builder, item, reviewer, useInteropApp } from './interoperability.testutil'

describe('Windows-Matrix der Inbox-Wege mit isoliertem Profil', { timeout: 120000 }, () => {
  const inbox = useInteropApp()

  it.each(['first', 'all', 'none'] as const)(
    'delegiert an zwei Postfächer und setzt höchstens einmal fort (%s)',
    async (condition) => {
      const { app } = inbox
      const tester = await app.tester()
      const thread = await app.publish([reviewer, builder, 'agent:tester'], 'Start')
      const assignment = await app.publish([reviewer], 'Delegieren', thread, condition)
      const engine = await app.observe(true)
      await vi.waitFor(
        () =>
          expect(engine.snapshot().deliveries.find((row) => row.messageId === assignment)?.status).toBe('completed'),
        { timeout: 30000 }
      )
      // Beide Postfächer lesen denselben veröffentlichten Auftrag. Erst dann
      // beginnen die Antworten, damit ihre Reihenfolge für die Fortsetzung feststeht.
      const assigned = async (call: typeof app.call) => {
        const list = item(await call('list_messages'))['items']
        if (!Array.isArray(list)) throw new Error('Zustellung fehlt')
        const task = list.find((row) => isRecord(row) && row['body'] === 'Parallel prüfen')
        if (!isRecord(task)) throw new Error('Auftrag fehlt')
        return task
      }
      const [buildTask, testTask] = await Promise.all([assigned(app.call), assigned(tester)])
      expect(buildTask['message_id']).toBe(testTask['message_id'])
      expect(buildTask['delivery_id']).not.toBe(testTask['delivery_id'])
      const done = async (call: typeof app.call, task: typeof buildTask, name: string) => {
        const delivery_id = task['delivery_id']
        const claim = item(
          await call('claim_delivery', { delivery_id, expected_revision: task['revision'], idempotency_key: 'nehmen' })
        )
        const common = { delivery_id, claim_id: claim['claim_id'] }
        item(await call('acknowledge', { ...common, idempotency_key: 'beginn', phase: 'started' }))
        const reply = item(
          await call('reply', {
            claim_id: common.claim_id,
            parent_id: task['message_id'],
            body: name,
            idempotency_key: 'ergebnis'
          })
        )
        const end = { ...common, idempotency_key: 'ende', phase: 'completed', result_id: reply['message_id'] }
        const receipt = item(await call('acknowledge', end))
        expect(receipt).toHaveProperty('state', 'completed')
        expect(item(await call('acknowledge', end))).toEqual(receipt)
        await app.observe()
      }
      await done(app.call, buildTask, 'Build')
      if (condition === 'first') await vi.waitFor(() => expect(app.starts).toHaveLength(2), { timeout: 10000 })
      else expect(app.starts).toHaveLength(1)
      await done(tester, testTask, 'Test')
      if (condition !== 'none') await vi.waitFor(() => expect(app.starts).toHaveLength(2), { timeout: 10000 })
      await app.observe()
      expect(app.starts).toHaveLength(condition === 'none' ? 1 : 2)
    }
  )
})
