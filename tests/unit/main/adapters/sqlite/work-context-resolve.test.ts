import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { workContextClient, type WorkContextChange, type WorkContextStore } from '@src/main/ports/work-context-store'
import { workContextDatabase } from '@src/main/adapters/sqlite/work-context-worker'
import type { AgentRecipient } from '@src/shared/work-contexts/access'
import type { EntryChange, Provenance } from '@src/shared/work-contexts/entries'
import type { WorkContext } from '@src/shared/work-contexts/model'

const facts = { kind: 'git', path: '/p/main', folder: 'f', anchor: 'g', anchorPath: '/p/main/.git' } as const
const ziel = { id: 'a0000000-0000-4000-8000-000000000001', section: 'notes', text: 'Ziel' }
const notiz = { id: 'a0000000-0000-4000-8000-000000000002', section: 'notes', text: 'Notiz' }
const nutzer: Provenance = { origin: 'user' }
const agentB: Provenance = { origin: 'agent', author: 'Claude', sourceSession: 'session-b' }
const agent: AgentRecipient = { kind: 'agent', session: 's1', instance: 'codex', agent: 'codex', account: 'konto' }
const uuid = () => crypto.randomUUID()

function value<T>(reply: { value: T } | { reason: string }): T {
  if (!('value' in reply)) throw new Error(reply.reason)
  return reply.value
}
const change = (base: number, changes: EntryChange[], more: Partial<WorkContextChange> = {}): WorkContextChange => ({
  operationId: uuid(),
  base,
  changes,
  provenance: nutzer,
  ...more
})
const edit = (text: string, base?: number): EntryChange => ({ kind: 'edit', id: ziel.id, text, ...(base && { base }) })

// Ein Bestand anlegen und öffnen dauert unter Windows in CI länger als 5 s (bis 8 s gemessen).
describe('Konflikte über den normalen Änderungsweg entscheiden (Ticket 55)', { timeout: 30_000 }, () => {
  let store: WorkContextStore
  let projectId: string
  let id: string
  /** Ein Stand mit Konflikt: Nutzer schrieb „Ziel A“ (Revision 2), der Agent „Ziel B“ (Revision 3). */
  let conflicted: WorkContext
  beforeEach(async () => {
    const execute = workContextDatabase(':memory:')
    let clock = 1000
    store = workContextClient(
      async (request) => execute(structuredClone(request)),
      () => clock++
    )
    const bound = value(await store.bind(facts))
    if (bound.kind !== 'bound') throw new Error('nicht gebunden')
    projectId = bound.projectId
    id = value(
      await store.create(projectId, { operationId: uuid(), title: 'Stand', entries: [ziel, notiz], provenance: nutzer })
    ).id
    await store.update(projectId, id, change(1, [edit('Ziel A')]))
    conflicted = value(await store.update(projectId, id, { ...change(1, [edit('Ziel B')]), provenance: agentB }))
  })
  afterEach(async () => {
    await store.close()
  })
  const conflictId = () => conflicted.conflicts[0]!.id

  it('liest den Konflikt mit Basis, behaltener und heutiger Revision', () => {
    expect(conflicted.conflicts).toEqual([
      expect.objectContaining({ entryId: ziel.id, base: 1, revision: 3, kept: 2, current: 2, author: 'Claude' })
    ])
  })

  it('„Andere übernehmen“ schreibt die abweichende Fassung als neue Revision und schließt den Konflikt', async () => {
    const taken = value(await store.update(projectId, id, change(3, [edit('Ziel B')], { resolve: [conflictId()] })))
    expect(taken).toMatchObject({ revision: 4, conflicts: [] })
    expect(taken.entries).toEqual([{ ...ziel, text: 'Ziel B' }, notiz])
    expect(value(await store.history(projectId, id)).at(-1)).toMatchObject({ revision: 4, origin: 'user' })
  })

  it('„Meine behalten“ ergibt eine eigene Revision ohne Inhaltsänderung; Ablehnen lässt sich zurücknehmen', async () => {
    const kept = value(await store.update(projectId, id, change(3, [], { resolve: [conflictId()] })))
    expect(kept).toMatchObject({ revision: 4, conflicts: [] })
    expect(kept.entries).toEqual([{ ...ziel, text: 'Ziel A' }, notiz])
    const reopened = value(await store.update(projectId, id, change(4, [], { reopen: [conflictId()] })))
    expect(reopened).toMatchObject({ revision: 5, conflicts: [{ id: conflictId(), kept: 2, current: 2 }] })
    // Zweimal zurücknehmen geht nicht: Der Konflikt ist schon offen.
    expect(await store.update(projectId, id, change(5, [], { reopen: [conflictId()] }))).toEqual({ reason: 'invalid' })
  })

  it('Kombinieren schreibt den bearbeiteten Text; unabhängige Einträge bleiben währenddessen änderbar', async () => {
    const other = value(
      await store.update(projectId, id, change(3, [{ kind: 'edit', id: notiz.id, text: 'Notiz neu' }]))
    )
    expect(other.conflicts).toHaveLength(1)
    // Entschieden auf der Revision, die der Nutzer verglich; die unabhängige Änderung stört nicht.
    const combined = value(
      await store.update(projectId, id, change(3, [edit('Ziel A\n\nZiel B')], { resolve: [conflictId()] }))
    )
    expect(combined.entries).toEqual([
      { ...ziel, text: 'Ziel A\n\nZiel B' },
      { ...notiz, text: 'Notiz neu' }
    ])
    expect(combined.conflicts).toEqual([])
  })

  it('eine dritte Änderung an der behaltenen Fassung erzwingt einen neuen Vergleich', async () => {
    const third = value(await store.update(projectId, id, change(3, [edit('Ziel C')])))
    expect(third.conflicts).toMatchObject([{ id: conflictId(), kept: 2, current: 4 }])
    expect(await store.update(projectId, id, change(3, [edit('Ziel B')], { resolve: [conflictId()] }))).toEqual({
      reason: 'stale'
    })
    expect(await store.update(projectId, id, change(3, [], { resolve: [conflictId()] }))).toEqual({ reason: 'stale' })
    // Nichts geschrieben, kein neuer Konflikt.
    expect(value(await store.read(projectId, id))).toMatchObject({ revision: 4, conflicts: [{ id: conflictId() }] })
    // Neu verglichen auf Revision 4: Jetzt gilt die Entscheidung.
    const taken = value(await store.update(projectId, id, change(4, [edit('Ziel B')], { resolve: [conflictId()] })))
    expect(taken).toMatchObject({ revision: 5, conflicts: [], entries: [{ text: 'Ziel B' }, notiz] })
  })

  it('nach „Andere übernehmen“ oder einer späteren Änderung lässt sich nichts mehr zurücknehmen', async () => {
    await store.update(projectId, id, change(3, [edit('Ziel B')], { resolve: [conflictId()] }))
    expect(await store.update(projectId, id, change(4, [], { reopen: [conflictId()] }))).toEqual({ reason: 'stale' })
  })

  it('zwei parallele Vorschläge zum selben Eintrag: Wer einen übernimmt, muss den anderen neu vergleichen', async () => {
    const second = value(
      await store.update(projectId, id, {
        ...change(1, [edit('Ziel C')]),
        provenance: { origin: 'agent', author: 'Codex' }
      })
    )
    expect(second.conflicts).toHaveLength(2)
    const [eins, zwei] = second.conflicts
    value(await store.update(projectId, id, change(4, [edit('Ziel C')], { resolve: [zwei!.id] })))
    expect(await store.update(projectId, id, change(4, [], { resolve: [eins!.id] }))).toEqual({ reason: 'stale' })
    expect(value(await store.read(projectId, id)).conflicts).toMatchObject([{ id: eins!.id, kept: 2, current: 5 }])
  })

  it('wiederholt mit derselben Vorgangs-ID wirkt die Entscheidung einmal', async () => {
    const decision = change(3, [], { resolve: [conflictId()] })
    value(await store.update(projectId, id, decision))
    expect(value(await store.update(projectId, id, decision))).toMatchObject({ revision: 4, conflicts: [] })
  })

  it('stellt einen gelöschten Eintrag mit der abweichenden Fassung wieder her', async () => {
    const second = value(
      await store.create(projectId, { operationId: uuid(), title: 'Zwei', entries: [ziel], provenance: nutzer })
    )
    await store.update(projectId, second.id, change(1, [{ kind: 'remove', id: ziel.id }]))
    const both = value(await store.update(projectId, second.id, { ...change(1, [edit('B')]), provenance: agentB }))
    expect(both.entries).toEqual([])
    const restored = value(
      await store.update(projectId, second.id, change(3, [edit('B', 3)], { resolve: [both.conflicts[0]!.id] }))
    )
    expect(restored).toMatchObject({ entries: [{ ...ziel, text: 'B' }], conflicts: [] })
  })

  it('entscheidet einen Konflikt am Namen mit dem gewählten Titel', async () => {
    await store.update(projectId, id, change(3, [], { title: 'Mein Name' }))
    const renamed = value(
      await store.update(projectId, id, { ...change(3, [], { title: 'Fremder Name' }), provenance: agentB })
    )
    const title = renamed.conflicts.find(({ entryId }) => entryId === null)!
    expect(title).toMatchObject({ kept: 4, current: 4, proposal: { kind: 'rename', title: 'Fremder Name' } })
    const taken = value(
      await store.update(projectId, id, change(5, [], { title: 'Fremder Name', titleBase: 5, resolve: [title.id] }))
    )
    expect(taken.title).toBe('Fremder Name')
    expect(taken.conflicts.some(({ entryId }) => entryId === null)).toBe(false)
  })

  it('lehnt Unbekanntes, Doppeltes und Entscheidungen eines Agenten ab', async () => {
    expect(await store.update(projectId, id, change(3, [], { resolve: [uuid()] }))).toEqual({ reason: 'invalid' })
    expect(
      await store.update(projectId, id, change(3, [], { resolve: [conflictId()], reopen: [conflictId()] }))
    ).toEqual({ reason: 'invalid' })
    await store.setSectionRight(projectId, id, { section: 'notes', role: 'edit', confirm: false, export: false })
    await store.grant(projectId, id, { scope: 'session', use: 'target', recipient: agent })
    const as = { recipient: agent, at: 5000 }
    expect(await store.update(projectId, id, change(3, [edit('Ziel B')], { resolve: [conflictId()] }), as)).toEqual({
      reason: 'denied',
      cause: 'user-only'
    })
    expect(value(await store.read(projectId, id)).conflicts).toHaveLength(1)
  })
})
