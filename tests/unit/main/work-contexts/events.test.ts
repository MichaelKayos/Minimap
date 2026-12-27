import { describe, expect, it, vi } from 'vitest'
import * as v from 'valibot'
import type { WorkContextStore } from '@src/main/ports/work-context-store'
import { nativeEvent, type NativeEvent } from '@src/shared/sessions/native-session'
import { hash, S1, seeded, session } from './event-seed'
import { closingCause } from '@src/shared/work-contexts/events'
import { snapshot, ticket } from '../../builders'

const event = (fields: object): NativeEvent => v.parse(nativeEvent, { sessionId: S1, runId: 'r1', ...fields })
const failedTest = event({
  kind: 'tool',
  sequence: 4,
  tool: { actionId: 'a1', action: 'command', target: 'npm test', status: 'failed', exitCode: 1, provenance: 'observed' }
})

async function testsOf(store: WorkContextStore, projectId: string, id: string) {
  const read = await store.read(projectId, id)
  if (!('value' in read)) throw new Error('nicht lesbar')
  return read.value.entries.filter((entry) => entry.section === 'tests').map((entry) => entry.text)
}

describe('Erfassung technischer Ereignisse (Ticket 62)', () => {
  it('ordnet Meldungen eines Laufs nach einem Wechsel von A nach B weiter A zu, einmal', async () => {
    const { store, projectId, a, b, events, link } = await seeded()
    const changes = vi.fn()
    events.onFacts(changes)
    events.observe(
      session,
      event({ kind: 'started', sequence: 1, config: { model: 'm', effort: null, profile: 'read-only', cwd: '/root' } })
    )
    await events.settled()
    await store.attachSession(projectId, b, { ...link, origin: false })
    events.observe(session, failedTest)
    events.observe(session, failedTest)
    await events.settled()
    expect(await testsOf(store, projectId, a)).toEqual(['Tests · fehlgeschlagen · npm test'])
    expect(await testsOf(store, projectId, b)).toEqual([])
    expect(changes).toHaveBeenCalledOnce()
    expect(changes).toHaveBeenCalledWith({ id: a, revision: 2 })
  })

  it('übergeht gewöhnliche Antworten und Messwerte ohne Zugriff auf den Bestand', async () => {
    const { store, events } = await seeded()
    const record = vi.spyOn(store, 'recordFact')
    const note = vi.spyOn(store, 'noteRun')
    events.observe(session, event({ kind: 'text-delta', sequence: 2, text: 'Alle Tests bestanden.' }))
    events.observe(session, event({ kind: 'context-usage', sequence: 3, usage: null }))
    await events.settled()
    expect(record).not.toHaveBeenCalled()
    expect(note).not.toHaveBeenCalled()
  })

  it('hält Minimaps eigenen Commit mit Herkunft fest', async () => {
    const { store, projectId, a, events } = await seeded()
    events.observe(session, { kind: 'git-commit', sessionId: S1, hash })
    await events.settled()
    const facts = await store.facts(projectId, a)
    expect(facts).toMatchObject({ value: { facts: [{ kind: 'commit', subject: hash, source: 'minimap' }] } })
  })

  it('„Arbeitsstand aktualisieren“ erfasst den Commit an HEAD einmal für den gewählten Stand', async () => {
    const { store, projectId, b, events } = await seeded()
    expect(await events.refresh('/root', b)).toEqual({ value: { added: 1 } })
    expect(await events.refresh('/root', b)).toEqual({ value: { added: 0 } })
    const facts = await store.facts(projectId, b)
    expect(facts).toMatchObject({
      value: { facts: [{ kind: 'commit', source: 'git', subject: `${hash.slice(0, 12)} · main`, state: 'recorded' }] }
    })
  })

  it('prüft beim Sessionwechsel den bisherigen Stand mit derselben Regel', async () => {
    const { store, projectId, a, b, events, link } = await seeded()
    const reply = await events.switching('/root', S1, b, async () =>
      store.attachSession(projectId, b, { ...link, origin: false })
    )
    expect(reply).toEqual({ value: true })
    expect(await store.facts(projectId, a)).toMatchObject({
      value: { facts: [{ kind: 'session' }, { kind: 'commit', source: 'git' }] }
    })
    expect(await store.facts(projectId, b)).toMatchObject({ value: { facts: [{ kind: 'session' }] } })
  })

  it('hält die Sessionbindung beim Wechsel an beiden Ständen mit Herkunft und Zeitpunkt fest (62.1)', async () => {
    const { store, projectId, a, b, events, link } = await seeded()
    await events.switching('/root', S1, b, async () => store.attachSession(projectId, b, { ...link, origin: false }))
    const links = await store.sessionLinks(projectId)
    if (!('value' in links)) throw new Error('keine Bindungen')
    const at = links.value.links.find((row) => row.contextId === b)?.updated
    const sessionFacts = async (id: string) => {
      const read = await store.facts(projectId, id)
      if (!('value' in read)) throw new Error('keine Fakten')
      return read.value.facts.filter((fact) => fact.kind === 'session')
    }
    expect(await sessionFacts(b)).toMatchObject([
      { source: 'minimap', session: S1, at, state: 'recorded', text: `Session · ${S1.slice(0, 8)} · Schreibziel` }
    ])
    expect(await sessionFacts(a)).toMatchObject([
      { source: 'minimap', session: S1, at, text: expect.stringMatching(/Gelöst$/) }
    ])
  })

  it('ein abgewiesener Wechsel und das erneute Binden an dasselbe Ziel ergeben keinen Bindungsfakt (62.1)', async () => {
    const { store, projectId, a, b, events, link } = await seeded()
    await events.switching('/root', S1, b, async () => ({ reason: 'not-found' }) as const)
    await events.switching('/root', S1, a, async () => store.attachSession(projectId, a, link))
    for (const id of [a, b]) expect(await store.facts(projectId, id)).toMatchObject({ value: { facts: [] } })
  })

  it('hält die CI aus Minimaps Rückmeldung beim heutigen Schreibziel der Session fest (62.1)', async () => {
    const { store, projectId, a, b, events } = await seeded()
    const feedback = {
      kind: 'git-feedback',
      sessionId: S1,
      number: 7,
      version: 'b'.repeat(64),
      items: [{ kind: 'check', checkState: 'failed' }],
      partial: false
    } as const
    events.observe(session, feedback)
    events.observe(session, feedback)
    events.observe(session, { ...feedback, items: [{ kind: 'check', checkState: 'pending' }] })
    await events.settled()
    expect(await store.facts(projectId, a)).toMatchObject({
      value: { facts: [{ kind: 'ci', outcome: 'failed', subject: '#7', source: 'minimap', session: S1 }] }
    })
    expect(await store.facts(projectId, b)).toMatchObject({ value: { facts: [] } })
  })

  it('ordnet die Rückmeldung einer Session ohne Schreibziel keinem Stand zu (62.1)', async () => {
    const { store, projectId, a, b, events } = await seeded()
    const other = '9c3f2d74-57c3-4f70-9c5d-4b6b2d2e3c21'
    const items = [{ kind: 'check', checkState: 'passed' }] as const
    events.observe(session, {
      kind: 'git-feedback',
      sessionId: other,
      number: 7,
      version: 'b'.repeat(64),
      items,
      partial: false
    })
    await events.settled()
    for (const id of [a, b]) expect(await store.facts(projectId, id)).toMatchObject({ value: { facts: [] } })
  })

  it('übernimmt Vorgemerktes erst bei der Rückkehr und meldet die neue Revision', async () => {
    const { store, projectId, a, events } = await seeded()
    await store.setState(projectId, a, 'pause')
    events.observe(session, failedTest)
    await events.settled()
    expect(await testsOf(store, projectId, a)).toEqual([])
    const changes = vi.fn()
    events.onFacts(changes)
    expect(await events.settleHeld('/root', a, 'take')).toMatchObject({ value: { state: 'active', revision: 2 } })
    expect(changes).toHaveBeenCalledWith({ id: a, revision: 2 })
    expect(await testsOf(store, projectId, a)).toHaveLength(1)
  })
})

const T1 = '.scratch/alpha/issues/01-ticket.md'
const blocked = snapshot({
  tickets: [ticket({ blockedBy: ['02'] }), ticket({ path: 'b.md', number: '02', title: 'Basis' })]
})
const finished = snapshot({ tickets: [ticket({ status: 'resolved' })] })

describe('Fakten aus dem Board (Ticket 62)', () => {
  it('„Arbeitsstand aktualisieren“ liest Ticketstatus und Featureabschluss und schlägt den Abschluss vor', async () => {
    const { store, projectId, a, events } = await seeded()
    await store.link(projectId, a, { kind: 'ticket', ref: T1 })
    expect(await events.refresh('/root', a, finished)).toEqual({ value: { added: 3 } })
    expect(await events.refresh('/root', a, finished)).toEqual({ value: { added: 0 } })
    const facts = await store.facts(projectId, a)
    if (!('value' in facts)) throw new Error('keine Fakten')
    expect(facts.value.facts.map((fact) => [fact.kind, fact.source])).toEqual(
      expect.arrayContaining([
        ['ticket', 'board'],
        ['feature-done', 'board']
      ])
    )
    expect(closingCause('active', facts.value)?.kind).toBe('feature-done')
  })

  it('folgt neuen Ständen des Boards: nur der neueste zählt, nur verknüpfte Stände, jeder Fakt einmal', async () => {
    const { store, projectId, a, b, events } = await seeded()
    await store.link(projectId, a, { kind: 'ticket', ref: T1 })
    const changes = vi.fn()
    events.onFacts(changes)
    events.boardChanged('/root', finished)
    events.boardChanged('/root', blocked)
    await events.settled()
    expect(await store.facts(projectId, b)).toMatchObject({ value: { facts: [] } })
    const facts = await store.facts(projectId, a)
    if (!('value' in facts)) throw new Error('keine Fakten')
    // Blocker sind in der Vorlage `suggest` mit Bestätigung: festgehalten, nicht in den Inhalt.
    expect(facts.value.facts.map((fact) => [fact.kind, fact.text, fact.state])).toEqual([
      ['ticket', 'Ticket · alpha #01 Ticket · ready-for-agent', 'recorded'],
      ['blocker', 'Blocker · alpha #01 Ticket ← #02 Basis', 'recorded']
    ])
    const seen = changes.mock.calls.length
    events.boardChanged('/root', blocked)
    await events.settled()
    expect(changes).toHaveBeenCalledTimes(seen)
  })

  it('ein Blocker kommt nur mit dem Recht „bearbeiten ohne Bestätigung“ in den Inhalt', async () => {
    const { store, projectId, a, events } = await seeded()
    await store.link(projectId, a, { kind: 'ticket', ref: T1 })
    await store.setSectionRight(projectId, a, { section: 'blockers', role: 'edit', confirm: false, export: false })
    events.boardChanged('/root', blocked)
    await events.settled()
    const read = await store.read(projectId, a)
    if (!('value' in read)) throw new Error('nicht lesbar')
    const blockers = read.value.entries.filter((entry) => entry.section === 'blockers').map((entry) => entry.text)
    expect(blockers).toEqual(['Blocker · alpha #01 Ticket ← #02 Basis'])
  })
})

describe('Verdichtung als Anlass (Ticket 71)', () => {
  it('hält sie beim Stand ihres Laufs fest, prüft ihn nach derselben Regel und ändert keinen Inhalt', async () => {
    const { store, projectId, a, b, events, link } = await seeded()
    events.observe(
      session,
      event({ kind: 'started', sequence: 1, config: { model: 'm', effort: null, profile: 'read-only', cwd: '/root' } })
    )
    await events.settled()
    const before = await store.read(projectId, a)
    await store.attachSession(projectId, b, { ...link, origin: false })
    const done = { kind: 'compaction', sessionId: S1, compactionId: 'observed-4', trigger: 'provider', runId: 'r1' }
    events.observe(session, done as never)
    events.observe(session, done as never)
    // Das rohe Ereignis selbst ist kein Fakt: Doppelte Meldungen zählen über das Protokoll einmal.
    events.observe(session, event({ kind: 'compacted', sequence: 4, outcome: 'completed' }))
    await events.settled()
    expect(await store.facts(projectId, a)).toMatchObject({
      value: {
        facts: [
          { kind: 'compaction', source: 'provider', outcome: 'completed', state: 'recorded', runId: 'r1' },
          { kind: 'commit', source: 'git', state: 'recorded' }
        ]
      }
    })
    expect(await store.facts(projectId, b)).toMatchObject({ value: { facts: [] } })
    const after = await store.read(projectId, a)
    expect('value' in after && after.value.revision).toBe('value' in before && before.value.revision)
  })

  it('ordnet einen Auftrag ohne Lauf dem heutigen Schreibziel zu, mit Minimap als Herkunft', async () => {
    const { store, projectId, a, events } = await seeded()
    events.observe(session, { kind: 'compaction', sessionId: S1, compactionId: 'c1', trigger: 'requested' } as never)
    await events.settled()
    expect(await store.facts(projectId, a)).toMatchObject({
      value: { facts: [{ kind: 'compaction', source: 'minimap' }, { kind: 'commit' }] }
    })
  })
})
