import { expect, it } from 'vitest'
import { parse } from 'valibot'
import { conversation } from '@src/shared/contract/native'
import { nativeEvent } from '@src/shared/sessions/native-session'
import { savedDraft } from '@src/shared/sessions/native-draft'
import { nativePlan } from '@src/shared/sessions/native-plan'
import { newDraft, capture } from '@src/renderer/src/sessions/native-queue'
import { planMonitor, editSteps, beginPlan, rejectPlan } from '@src/renderer/src/sessions/native-plan'
import { restoreDraft, snapshotDraft } from '@src/renderer/src/sessions/native-draft'
const sessionId = '75cc9116-cc41-48df-a12e-8daf5cd164a1'
const bound = { sessionId, runId: 'r' }
const initial = { commandId: 'c', goal: 'Prüfen', phase: 'drafting', steps: [] }
const started = {
  ...bound,
  kind: 'started',
  sequence: 1,
  config: { model: 'm', profile: 'read-only', effort: null, cwd: '/root' }
}
function turn(...bodies: object[]) {
  const events = [started, ...bodies.map((event, i) => ({ ...bound, sequence: i + 2, ...event }))]
  return parse(conversation.entries.history.item, { commandId: 'c', prompt: 'Auftrag', events })
}
function setup() {
  const draft = newDraft()
  const plan = parse(nativePlan, initial)
  draft.plan = plan
  return { draft, plan, monitor: planMonitor(draft) }
}
const text = (value: string) => ({ kind: 'text-delta', text: value })
it('kennzeichnet ausgelassene Schritte, statt einen gekürzten Plan als vollständig anzubieten', () => {
  for (const overflow of ['- [ ] ' + 'x'.repeat(1001), '- [ ] Weiter\n'.repeat(24)]) {
    const { plan, monitor } = setup()
    monitor.reset([turn(text('- [ ] Anfang\n' + overflow), { kind: 'completed' })])
    expect(plan.phase).toBe('partial')
    expect(plan.steps[0]?.text).toBe('Anfang')
  }
})
it('liest aufgeteilte Aufgaben und ignoriert Code, andere Läufe und spätere Antworten', () => {
  const { monitor, plan } = setup()
  monitor.reset([turn(text('- [ ] Erst'), text('er\n```\n- [ ] Code\n```\n2. Zweiter'))])
  monitor.append(parse(nativeEvent, { ...bound, runId: 'wrong', sequence: 4, kind: 'completed' }))
  expect(plan.phase).toBe('drafting')
  monitor.append(parse(nativeEvent, { ...bound, sequence: 4, kind: 'completed' }))
  expect(plan.phase).toBe('review')
  expect(plan.steps.map((item) => item.text)).toEqual(['Erster', 'Zweiter'])
  editSteps(plan.steps, 0, 1)
  editSteps(plan.steps, 1, 1)
  editSteps(plan.steps, 0, 0)
  expect(plan.steps[0]?.text).toBe('Erster')
  monitor.reset([turn(text('1. Anderer Text'), { kind: 'completed' })])
  expect(plan.steps[0]?.text).toBe('Erster')
})
it.each(['failed', 'interrupted', 'completed', 'connection-lost'])(
  'erhält bei %s offene Schritte ohne stillen Neustart',
  (kind) => {
    const { draft, plan, monitor } = setup()
    plan.phase = 'implementing'
    plan.steps = [
      { text: 'A', done: false },
      { text: 'B', done: false }
    ]
    monitor.reset([turn(text('- [x] 1\n'), text('- [x] 3'))])
    expect(plan.steps[0]?.done).toBe(true)
    expect(plan.steps[1]?.done).toBe(false)
    const event =
      kind === 'connection-lost'
        ? { sessionId, kind }
        : kind === 'failed'
          ? { ...bound, kind, reason: 'failed', reusable: true }
          : { ...bound, kind }
    monitor.append(parse(nativeEvent, { ...event, sequence: 4 }))
    expect(plan.phase).toBe(kind === 'completed' ? 'incomplete' : kind === 'connection-lost' ? 'unconfirmed' : kind)
    const data = parse(savedDraft, { ...snapshotDraft(draft), revision: 'a' })
    const restored = newDraft()
    restoreDraft(restored, data, new Set())
    expect(restored.plan).toEqual(plan)
    expect(restored.queue.waiting).toBeNull()
  }
)
it('startet bei fehlender Bindung oder unzulässigen Rechten keine Umsetzung', () => {
  const { draft, plan, monitor } = setup()
  monitor.reset([])
  expect(plan.phase).toBe('unconfirmed')
  draft.options = { model: 'm', effort: null, profile: 'read-only' }
  plan.steps = [{ text: 'A', done: false }]
  const input = capture(draft, draft.options)
  expect(beginPlan(draft, input, 'c', true)).toBe(false)
  expect(beginPlan(draft, input, 'c', false)).toBe(false)
  plan.phase = 'drafting'
  rejectPlan(plan, 'other')
  expect(plan.phase).toBe('drafting')
  rejectPlan(plan, 'c')
  expect(plan.phase).toBe('unconfirmed')
})
