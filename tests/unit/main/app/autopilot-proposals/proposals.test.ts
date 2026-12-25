/** Ein Agent schlägt einen Autopiloten vor (workflows/78): Der Vorschlag wirkt nicht, und jeder Grund ist behebbar. */
import { describe, expect, it } from 'vitest'
import { holderOf } from '@src/shared/agent-api/caller'
import { autopilotProposals as contract } from '@src/shared/contract/autopilot-proposals'
import { buildDefinition } from '@src/shared/workflows/autopilots/form'
import { MOST_PROPOSALS } from '@src/shared/workflows/autopilots/limits'
import { done, workflow } from '@tests/support/autopilot-world'
import { codex, elsewhere, gemini, HERE, onMoved, ours, proposalHarness, template } from './harness'

const own = { name: 'Abnahme', template: 'pruefen' }
const moved = { ticket: 'a.md', from: 'todo', to: 'done' }
const refusal = (reason: string) => ({ reason })

describe('Lesen', () => {
  it('nennt Ereignisse mit Satz, Feldern und Werten; ein abgewähltes fehlt', async () => {
    const all = proposalHarness({ off: ['ticket.created'] })
    const answer = await all.answer('autopilots.events')
    const { events } = (answer as unknown as { value: { events: { event: string }[] } }).value
    expect(events.find(({ event }) => event === 'ticket.moved')).toEqual({
      event: 'ticket.moved',
      summary: expect.stringContaining('board column'),
      fields: [{ name: 'ticket' }, { name: 'from', valuesFrom: 'columns' }, { name: 'to', valuesFrom: 'columns' }]
    })
    expect(events.map(({ event }) => event)).not.toContain('ticket.created')
  })

  it('nennt Autopiloten, Vorlagen, Workflows und offene Vorschläge, eigene markiert', async () => {
    const all = proposalHarness()
    await all.publish(workflow('Bau', onMoved))
    await all.proposed(own)
    const { value } = (await all.answer('autopilots.list', {}, gemini)) as unknown as { value: object }
    expect(value).toMatchObject({
      autopilots: [{ id: 'bau', name: 'Bau', state: 'off', trigger: onMoved.trigger, parallel: 1, doneWhen: [] }],
      templates: [{ id: 'pruefen', name: 'Prüfen', trigger: onMoved.trigger, startFields: [] }],
      workflows: [{ id: 'bau', name: 'Bau' }],
      proposals: [{ name: 'Abnahme', proposer: 'Codex', own: false, template: 'pruefen', trigger: onMoved.trigger }]
    })
  })

  it('verlangt für die Liste „Sehen“, für die Ereignisse nur „Ansicht“ (architecture, E259)', async () => {
    const all = proposalHarness({ names: {} })
    all.access.grant(holderOf(codex), HERE, 'view')
    // Eine Session von Minimap hat „Ansicht“ ohne Erteilung.
    for (const caller of [codex, ours]) {
      expect(await all.answer('autopilots.events', {}, caller)).toMatchObject({ ok: true })
      expect(await all.answer('autopilots.list', {}, caller)).toMatchObject(refusal('access-pending'))
      expect(all.access.overview(HERE).requests).toMatchObject([{ holder: holderOf(caller), level: 'see' }])
      all.access.grant(holderOf(caller), HERE, 'see')
      expect(await all.answer('autopilots.list', {}, caller)).toMatchObject({ ok: true })
    }
  })

  it('liest die Liste mit „Steuern“, das Vorschlagen verlangt', async () => {
    const all = proposalHarness({ names: {} })
    all.access.grant(holderOf(codex), HERE, 'control')
    expect(await all.answer('autopilots.list')).toMatchObject({ ok: true })
    expect(await all.propose(own)).toMatchObject({ ok: true })
  })
})

describe('Vorschlagen', () => {
  it('steht mit dem Namen des erkannten Aufrufers in der Liste, nur in seiner Umgebung', async () => {
    const all = proposalHarness()
    const id = await all.proposed(own)
    const row = { id, revision: 1, proposer: 'Codex', source: { kind: 'template', id: 'pruefen' }, parallel: 1 }
    expect(await all.listed()).toEqual([{ ...row, name: 'Abnahme', trigger: onMoved.trigger }])
    expect(await all.listed(all.foreign)).toEqual([])
    expect(all.page.send).toHaveBeenCalledExactlyOnceWith(contract.changed.channel, await all.listed())
    expect(all.foreign.send).not.toHaveBeenCalled()
  })

  it('nimmt keinen Namen des Agenten, keinen Zustand und keine Rechte an', async () => {
    const all = proposalHarness()
    for (const extra of [{ proposer: 'Minimap' }, { enabled: true }, { keys: ['a'] }, { definition: {} }])
      expect(await all.propose({ ...own, ...extra })).toMatchObject(refusal('invalid-input'))
    expect(await all.listed()).toEqual([])
  })

  it('wirkt nicht: keine Datei, keine Aktivierung, kein Lauf; erst eingeschaltet startet er beim Ereignis', async () => {
    const all = proposalHarness()
    await all.proposed(own)
    await all.deliver('ticket.moved', moved)
    expect([all.files.contents().size, all.activations(), all.runs()]).toEqual([0, [], []])

    // Der Mensch schaltet ein, mit dem, was der Dialog aus dem Vorschlag zeigte.
    const [proposal] = await all.listed()
    await all.publish(
      buildDefinition({ name: proposal!.name, trigger: proposal!.trigger, source: template.definition }, 'neu')
    )
    const live = await all.monitor.preview({ id: 'neu', version: '1' })
    if ('reason' in live) throw new Error(live.reason)
    const keys = live.plan.permissions.map(({ key }) => key)
    expect(await all.monitor.triggers.activate({ plan: live.plan, values: {}, keys })).not.toHaveProperty('reason')
    await all.deliver('ticket.moved', moved)
    expect(all.runs()).toHaveLength(1)
  })

  it('lässt einen eingeschalteten Autopiloten unverändert, auch beim Ändern und Zurückziehen', async () => {
    const all = proposalHarness()
    await all.publish(workflow('Bau', onMoved))
    const live = await all.monitor.preview({ id: 'bau', version: '1' })
    if ('reason' in live) throw new Error(live.reason)
    await all.monitor.triggers.activate({ plan: live.plan, values: {}, keys: live.plan.permissions.map((r) => r.key) })
    const before = structuredClone({ on: all.activations(), files: [...all.files.contents()] })
    expect(before.on).toMatchObject([{ status: 'active' }])

    const again = { name: 'Bau zwei', workflow: 'bau', parallel: 3 }
    const proposal = await all.proposed(again)
    await all.proposed({ ...again, proposal, trigger: { event: 'ticket.created' } })
    expect(await all.propose({ name: 'Bau', workflow: 'bau' })).toMatchObject(refusal('name-taken'))
    await all.answer('autopilots.withdraw', { proposal })
    expect({ on: all.activations(), files: [...all.files.contents()] }).toEqual(before)
  })

  it('schlägt den Namen eines entfernten Autopiloten wieder vor', async () => {
    const all = proposalHarness()
    await all.publish(workflow('Bau', onMoved))
    expect(await all.propose({ ...own, name: 'Bau' })).toMatchObject(refusal('name-taken'))
    const draft = done(await all.library.open({ file: 'Bau.bpmn' }))
    done(await all.library.archive({ file: draft.file, revision: draft.revision, archived: true }))
    await all.proposed({ ...own, name: 'Bau' })
    expect(await all.listed()).toMatchObject([{ name: 'Bau' }])
  })

  it('ersetzt mit `proposal` den eigenen und zählt die Fassung hoch', async () => {
    const all = proposalHarness()
    const proposal = await all.proposed(own)
    expect(await all.proposed({ ...own, name: 'Neu', parallel: 2, proposal })).toBe(proposal)
    expect(await all.listed()).toMatchObject([{ id: proposal, revision: 2, name: 'Neu', parallel: 2 }])
  })
})

describe('Angaben an Pull Requests (workflows/86)', () => {
  const labeled = { ...own, trigger: { event: 'pull-requests.label-added', where: { label: 'ready-for-dev' } } }

  it('trägt Tagesgrenze und „Vorhandene aufnehmen“ bis in den Dialog und in die Liste', async () => {
    const all = proposalHarness()
    const options = { startsPerDay: 50, existing: true }
    expect(await all.propose({ ...labeled, ...options })).toMatchObject({ value: options })
    expect(await all.listed()).toMatchObject([options])
    expect(await all.answer('autopilots.list')).toMatchObject({ value: { proposals: [options] } })
    expect(all.activations()).toEqual([])
  })

  it('lehnt ab, was nicht zum Ereignis oder zur Grenze passt', async () => {
    const all = proposalHarness()
    const merged = { ...own, trigger: { event: 'pull-requests.merged' } }
    for (const input of [
      { ...own, startsPerDay: 5 },
      { ...own, existing: true },
      { ...merged, existing: true }
    ])
      expect(await all.propose(input)).toMatchObject(refusal('invalid-pull-options'))
    for (const startsPerDay of [0, 101, 1.5])
      expect(await all.propose({ ...labeled, startsPerDay })).toMatchObject(refusal('invalid-input'))
    expect(await all.propose({ ...merged, startsPerDay: 5 })).toMatchObject({ ok: true })
  })
})

describe('Wem ein Vorschlag gehört', () => {
  it('weist fremde Umgebung, fremden Agenten und unbekannte Kennung ab', async () => {
    const all = proposalHarness()
    const proposal = await all.proposed(own)
    for (const [caller, reason] of [
      [elsewhere, 'outside-scope'],
      [gemini, 'not-own'],
      [ours, 'not-own']
    ] as const) {
      expect(await all.propose({ ...own, proposal }, caller)).toMatchObject(refusal(reason))
      expect(await all.answer('autopilots.withdraw', { proposal }, caller)).toMatchObject(refusal(reason))
    }
    expect(await all.answer('autopilots.withdraw', { proposal: 'x' })).toMatchObject(refusal('not-found'))
    expect(await all.propose({ ...own, proposal: 'x' })).toMatchObject(refusal('not-found'))
    expect(await all.listed()).toMatchObject([{ id: proposal, revision: 1 }])
    expect(await all.answer('autopilots.withdraw', { proposal }, codex)).toMatchObject({ ok: true })
    expect(await all.listed()).toEqual([])
  })
})

describe('Gründe', () => {
  const needs = {
    ...workflow('Bau', onMoved),
    settings: { startFields: [{ name: 'ziel', type: 'string', required: true }] }
  }
  const text = { completion: 'confirmation', instructions: 'Räum auf' }
  const loop = workflow('Kreis', onMoved, { kind: 'prompt', settings: text })
  it.each([
    ['unknown-source', { name: 'A' }],
    ['unknown-source', { name: 'A', template: 'pruefen', workflow: 'bau' }],
    ['unknown-source', { name: 'A', template: 'fehlt' }],
    ['unknown-source', { name: 'A', workflow: 'fehlt' }],
    ['unknown-event', { ...own, trigger: { event: 'gibt.es-nicht' } }],
    ['unknown-event', { ...own, trigger: { event: 'ext.fremd.fertig' } }],
    ['unknown-event', { ...own, trigger: { event: 'ticket.created' } }],
    ['invalid-filter', { ...own, trigger: { event: 'ticket.moved', where: { farbe: 'rot' } } }],
    ['invalid-filter', { ...own, trigger: { event: 'ticket.moved', where: { environment: '/projekt' } } }],
    ['invalid-inputs', { ...own, trigger: { event: 'ticket.moved', inputs: { fehlt: 'to' } } }],
    ['missing-inputs', { name: 'A', workflow: 'bau' }],
    ['could-loop', { name: 'A', workflow: 'kreis' }],
    ['invalid-name', { ...own, name: 'a/b' }],
    ['name-taken', { ...own, name: 'bau' }],
    ['sensitive', { ...own, trigger: { event: 'ticket.moved', where: { ticket: 'ghp_' + 'a1B2'.repeat(9) } } }],
    [
      'proposal-too-large',
      {
        ...own,
        trigger: {
          event: 'ticket.moved',
          where: Object.fromEntries(Array.from({ length: 20 }, (_, i) => ['f' + i, 'x'.repeat(450)]))
        }
      }
    ]
  ] as const)('%s, Fall %#', async (reason, input) => {
    const all = proposalHarness({ off: ['ticket.created'] })
    await all.publish(needs)
    await all.publish(loop)
    expect(await all.propose(input)).toMatchObject(refusal(reason))
    expect(await all.listed()).toEqual([])
    expect(all.page.send).not.toHaveBeenCalled()
  })

  it.each([
    ['kein Anbieter startet ohne Menschen', () => false],
    ['niemand sagt, ob einer es tut', null]
  ])('not-unattended: %s; ohne Agentenschritt spielt es keine Rolle', async (_why, unattended) => {
    const settings = { completion: 'confirmation', prompt: 'Prüfe', rights: 'read-only' }
    const onEnded = { trigger: { kind: 'event', event: 'workflow.run-ended' } }
    const agent = { ...template, id: 'agent', definition: workflow('Agent', onEnded, { kind: 'prompt', settings }) }
    const all = proposalHarness({ unattended, templates: [template, agent] })
    expect(await all.propose({ name: 'Mit', template: 'agent' })).toMatchObject(refusal('not-unattended'))
    expect(await all.propose(own)).toMatchObject({ ok: true })
    expect(await proposalHarness({ templates: [agent] }).propose({ name: 'Mit', template: 'agent' })).toMatchObject({
      ok: true
    })
  })

  it('too-many-proposals je Umgebung; ändern geht weiter', async () => {
    const all = proposalHarness()
    let last = ''
    for (let i = 0; i < MOST_PROPOSALS; i++) last = await all.proposed({ ...own, name: 'V' + i })
    expect(await all.propose({ ...own, name: 'Mehr' }, gemini)).toMatchObject(refusal('too-many-proposals'))
    expect(await all.propose({ ...own, name: 'Anders', proposal: last })).toMatchObject({ ok: true })
    expect(await all.propose(own, elsewhere)).toMatchObject({ ok: true })
    expect(await all.propose({ ...own, name: 'v0', proposal: last })).toMatchObject(refusal('name-taken'))
  })
})

describe('Verwerfen im Fenster', () => {
  it('entfernt nur die gesehene Fassung und nur in der eigenen Umgebung', async () => {
    const all = proposalHarness()
    const id = await all.proposed(own)
    await all.proposed({ ...own, name: 'Neu', proposal: id })
    const discard = (revision: number, page = all.page) => all.route.call(contract.discard, { id, revision }, page)
    expect(await discard(1)).toEqual({ reason: 'changed' })
    expect(await discard(2, all.foreign)).toEqual({ reason: 'missing' })
    expect(await all.listed()).toHaveLength(1)
    expect(await discard(2)).toEqual({ ok: true })
    expect(await all.listed()).toEqual([])
    expect(all.page.send).toHaveBeenLastCalledWith(contract.changed.channel, [])
  })
})
