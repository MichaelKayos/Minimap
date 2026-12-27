import { it, expect, vi } from 'vitest'
import { native } from '@src/shared/contract/native'
import { setup } from './native-harness'

it.each(['fake', 'claude'] as const)('plant über %s nur lesend und übernimmt nur bestätigte Schritte', async (id) => {
  const { call, a, b, provider, claude } = setup('complete')
  const agent = id === 'fake' ? provider : claude
  const selected = await call(native.open, id, a)
  if ('reason' in selected) throw Error(selected.reason)
  const { sessionId } = selected.value.snapshot
  await call(native.snapshot, sessionId, a)
  const start = vi.spyOn(agent, 'start')
  const options = { model: 'm', profile: 'read-only' as const, effort: null }
  const plan = { commandId: 'plan', phase: 'drafting' as const, goal: 'Anmeldung', steps: [] }
  const draft = { revision: 'first', plan, text: '', references: [], quote: '', items: [] }
  const message = {
    sessionId,
    commandId: 'plan',
    prompt: 'Anmeldung',
    options,
    references: [],
    planAt: 0,
    planAction: 'draft' as const
  }
  expect(await call(native.start, message, a)).toHaveProperty('reason', 'invalid-input')
  expect(await call(native.saveDraft, { sessionId, draft, previous: null }, a)).toEqual({ value: true })
  expect(await call(native.start, message, b)).toHaveProperty('reason', 'busy')
  const approval = { ...options, profile: 'approval' as const }
  expect(await call(native.start, { ...message, options: approval }, a)).toHaveProperty('reason', 'invalid-input')
  expect(await call(native.start, { ...message, after: { sequence: 0, runId: 'wrong' } }, a)).toHaveProperty('reason')
  expect(start).not.toHaveBeenCalled()
  expect(await call(native.start, message, a)).toMatchObject({ value: { history: [{ prompt: plan.goal }] } })
  expect(start.mock.calls[0]?.[0].config).toMatchObject({ profile: 'read-only' })
  expect(start.mock.calls[0]?.[0].prompt).toContain('- [ ]')
  const change = { ...message, planAt: 3, commandId: 'apply', planAction: 'implement' as const, prompt: '2. Prüfen' }
  const ready = {
    ...plan,
    commandId: 'apply',
    phase: 'implementing' as const,
    steps: [
      { text: 'Fertig', done: true },
      { text: 'Prüfen', done: false }
    ]
  }
  expect(
    await call(
      native.saveDraft,
      { sessionId, draft: { ...draft, revision: 'second', plan: ready }, previous: 'first' },
      a
    )
  ).toHaveProperty('value')
  expect(await call(native.start, { ...change, planAt: 2, options: approval }, a)).toHaveProperty(
    'reason',
    'invalid-input'
  )
  expect(await call(native.start, change, a)).toHaveProperty('reason', 'invalid-input')
  expect(await call(native.start, { ...change, options: approval, prompt: 'Anderer Text' }, a)).toHaveProperty(
    'reason',
    'invalid-input'
  )
  expect(await call(native.start, { ...change, options: approval }, a)).toHaveProperty('reason', 'unsupported')
  vi.spyOn(agent, 'capabilities').mockResolvedValue({
    value: {
      version: '1',
      profiles: ['read-only', 'approval'],
      models: [{ id: 'm', efforts: [], defaultEffort: null }],
      features: {
        stream: 'confirmed',
        sandbox: 'confirmed',
        'file-approval': 'confirmed',
        'command-approval': 'unsupported'
      }
    }
  })
  expect(await call(native.start, { ...change, options: { ...approval, shell: true } }, a)).toHaveProperty(
    'reason',
    'unsupported'
  )
  expect(await call(native.start, { ...change, options: approval }, a)).toHaveProperty('value')
  expect(start).toHaveBeenCalledTimes(2)
  expect(start.mock.calls[1]?.[0].config.shell).toBeUndefined()
  expect(start.mock.calls[1]?.[0].prompt).toContain('2. Prüfen')
  expect(start.mock.calls[1]?.[0].prompt).not.toContain('Fertig')
})
