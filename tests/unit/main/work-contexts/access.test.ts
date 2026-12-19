import { describe, expect, it } from 'vitest'
import { createWorkContexts } from '@src/main/work-contexts'
import type { FactFiles } from '@src/main/work-contexts/checkout-facts'
import type { AgentRecipient, SectionRight } from '@src/shared/work-contexts/access'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'

/** Ordner ohne Repository, je ein eigenes Projekt. */
const files: FactFiles = {
  kind: async () => undefined,
  readText: async () => undefined,
  realPath: async (path) => path,
  directoryId: async (path) => 'id:' + path
}
const env = '/projekt/a'
const user = { kind: 'user' } as const
const agent: AgentRecipient = { kind: 'agent', session: 's1', instance: 'codex', agent: 'codex', account: 'konto-a' }
const notes = { id: 'c3a1b2d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d', section: 'notes', text: 'Notiz' }
const personal = { id: 'a1b2c3d4-0000-4000-8000-000000000001', section: 'personal', text: 'Privat' }
const right = (section: string, role: SectionRight['role'], extra: Partial<SectionRight> = {}): SectionRight => ({
  section,
  role,
  confirm: false,
  export: false,
  ...extra
})
const edit = (id: string, text: string, base = 1) => ({
  operationId: crypto.randomUUID(),
  base,
  changes: [{ kind: 'edit' as const, id, text }],
  provenance: { origin: 'user' as const }
})
const denied = (cause: string) => ({ reason: 'denied', cause })

/** Ein Stand mit einem lesbaren und einem privaten Abschnitt, freigegeben für `agent` in Session s1. */
async function setup(scope: 'session' | 'durable' = 'session', use: 'target' | 'source' = 'target') {
  let clock = 1000
  const contexts = createWorkContexts(
    memoryWorkContextStore(() => clock),
    files,
    () => clock
  )
  const own = contexts.as(user)
  const made = await own.create(env, {
    operationId: crypto.randomUUID(),
    title: 'Stand',
    entries: [notes, personal],
    provenance: { origin: 'user' }
  })
  if (!('value' in made)) throw new Error('nicht angelegt')
  const id = made.value.id
  await contexts.setSectionRight(env, id, right('notes', 'read'))
  const grant = await contexts.grant(env, id, { scope, use, recipient: agent })
  if (!('value' in grant)) throw new Error('nicht freigegeben')
  clock += 10
  return { contexts, own, id, grant: grant.value, tick: () => (clock += 10) }
}

describe('Zugriffe der Agenten auf Arbeitsstände (M15, Ticket 51)', () => {
  it('Privat sperrt jede Weitergabe: Inhalt, Konflikte und Export', async () => {
    const { contexts, own, id } = await setup()
    await own.update(env, id, edit(personal.id, 'eins'))
    await own.update(env, id, edit(personal.id, 'zwei'))
    expect(await own.read(env, id)).toMatchObject({ value: { conflicts: [{ entryId: personal.id }] } })
    const seen = await contexts.as(agent).read(env, id)
    expect(seen).toMatchObject({ value: { entries: [notes], conflicts: [] } })
    expect(await own.check(env, id, 'export', 'personal')).toEqual(denied('private'))
    expect(await own.check(env, id, 'export', 'notes')).toEqual(denied('not-exported'))
    expect(await contexts.as(agent).check(env, id, 'search', 'personal')).toEqual(denied('private'))
  })

  it('Nur lesen sperrt Vorschläge und Änderungen, Vorschlagen ändert keinen Inhalt', async () => {
    const { contexts, own, id } = await setup()
    const view = contexts.as(agent)
    expect(await view.check(env, id, 'suggest', 'notes')).toEqual(denied('read-only'))
    expect(await view.update(env, id, edit(notes.id, 'vom Agenten'))).toEqual(denied('read-only'))
    await contexts.setSectionRight(env, id, right('notes', 'suggest'))
    expect(await view.check(env, id, 'suggest', 'notes')).toEqual({ value: 'propose' })
    expect(await view.update(env, id, edit(notes.id, 'vom Agenten'))).toEqual(denied('suggest-only'))
    expect(await own.read(env, id)).toMatchObject({ value: { revision: 1, entries: [notes, personal] } })
  })

  it('Bearbeiten lässt eine bestehende Bestätigungspflicht intakt und schreibt sonst mit Herkunft des Agenten', async () => {
    const { contexts, own, id } = await setup()
    const view = contexts.as(agent)
    await contexts.setSectionRight(env, id, right('notes', 'edit', { confirm: true }))
    expect(await view.update(env, id, edit(notes.id, 'vom Agenten'))).toEqual(denied('confirmation-required'))
    expect(await own.read(env, id)).toMatchObject({ value: { revision: 1 } })
    await contexts.setSectionRight(env, id, right('notes', 'edit'))
    expect(await view.update(env, id, edit(personal.id, 'fremd'))).toEqual(denied('private'))
    expect(await view.update(env, id, { ...edit(notes.id, 'x'), title: 'Neu' })).toEqual(denied('title-reserved'))
    // Ein neuer Eintrag mit der ID eines privaten behält dessen Abschnitt; Entwürfe und leere Vorgänge bleiben beim Nutzer.
    const reuse = {
      ...edit(notes.id, 'x'),
      changes: [{ kind: 'add' as const, entry: { ...personal, section: 'notes' } }]
    }
    expect(await view.update(env, id, reuse)).toEqual(denied('private'))
    expect(await view.update(env, id, { ...edit(notes.id, 'x'), draftId: crypto.randomUUID() })).toEqual(
      denied('user-only')
    )
    expect(await view.update(env, id, { ...edit(notes.id, 'x'), changes: [] })).toEqual(denied('user-only'))
    const written = await view.update(env, id, edit(notes.id, 'vom Agenten'))
    expect(written).toMatchObject({ value: { revision: 2, entries: [{ id: notes.id, text: 'vom Agenten' }] } })
    expect(written).not.toMatchObject({ value: { entries: [expect.anything(), expect.anything()] } })
    expect(await own.history(env, id)).toMatchObject({
      value: [{ origin: 'user' }, { origin: 'agent', author: 'codex', sourceSession: 's1' }]
    })
  })

  it('Wiederöffnen nur bei gleicher Session, Instanz, Agent und Konto', async () => {
    const { contexts, id } = await setup()
    expect(await contexts.as(agent).read(env, id)).toMatchObject({ value: { entries: [notes] } })
    for (const changed of [{ instance: 'codex-2' }, { agent: 'claude' }, { account: 'konto-b' }])
      expect(await contexts.as({ ...agent, ...changed }).read(env, id)).toEqual(denied('identity-changed'))
    expect(await contexts.as({ ...agent, session: 's2' }).read(env, id)).toEqual(denied('no-grant'))
    expect(await contexts.as({ ...agent, session: 's2' }).list(env)).toEqual({ value: [] })
  })

  it('Dauerrechte erlauben ausschließlich Lesen für den bestätigten Agenten und dasselbe Konto', async () => {
    const { contexts, id } = await setup('durable')
    await contexts.setSectionRight(env, id, right('notes', 'edit'))
    const later = contexts.as({ ...agent, session: 's9' })
    expect(await later.read(env, id)).toMatchObject({ value: { entries: [notes] } })
    expect(await later.list(env)).toMatchObject({ value: [{ id }] })
    expect(await later.update(env, id, edit(notes.id, 'x'))).toEqual(denied('durable-read-only'))
    expect(await later.check(env, id, 'suggest', 'notes')).toEqual(denied('durable-read-only'))
    expect(await contexts.as({ ...agent, session: 's9', account: 'konto-b' }).read(env, id)).toEqual(denied('no-grant'))
    expect(await contexts.as({ ...agent, session: 's9', agent: 'claude' }).read(env, id)).toEqual(denied('no-grant'))
  })

  it('ein Widerruf während einer offenen Vorschau wirkt vor der nächsten Aktion, auch für Listen, Suche, Vergleich und Meilensteine', async () => {
    const { contexts, id, grant, tick } = await setup()
    await contexts.setSectionRight(env, id, right('notes', 'edit'))
    const view = contexts.as(agent)
    // Die Vorschau: alles erlaubt.
    expect(await view.read(env, id)).toMatchObject({ value: { entries: [notes] } })
    expect(await view.list(env)).toMatchObject({ value: [{ id }] })
    for (const purpose of ['search', 'compare', 'milestone'] as const)
      expect(await view.check(env, id, purpose, 'notes')).toEqual({ value: 'disclose' })
    const replay = edit(notes.id, 'vom Agenten')
    expect(await view.update(env, id, replay)).toMatchObject({ value: { revision: 2 } })
    tick()
    expect(await contexts.revoke(env, id, grant.id)).toMatchObject({ value: { revoked: expect.any(Number) } })
    tick()
    expect(await view.read(env, id)).toEqual(denied('revoked'))
    expect(await view.list(env)).toEqual({ value: [] })
    expect(await view.revision(env, id, 1)).toEqual(denied('revoked'))
    expect(await view.history(env, id)).toEqual(denied('revoked'))
    for (const purpose of ['search', 'compare', 'milestone'] as const)
      expect(await view.check(env, id, purpose, 'notes')).toEqual(denied('revoked'))
    expect(await view.update(env, id, edit(notes.id, 'danach', 2))).toEqual(denied('revoked'))
    expect(await view.update(env, id, { ...edit(notes.id, 'danach', 2), title: 'Neu' })).toEqual(denied('revoked'))
    // Auch die Wiederholung eines schon geschriebenen Vorgangs liefert nach dem Widerruf keinen Inhalt.
    expect(await view.update(env, id, replay)).toEqual(denied('revoked'))
  })

  it('eine alte Version stellt keine Rechte wieder her', async () => {
    const { contexts, own, id } = await setup()
    expect(await contexts.as(agent).revision(env, id, 1)).toMatchObject({ value: { entries: [notes] } })
    await own.update(env, id, edit(notes.id, 'neu'))
    await contexts.setSectionRight(env, id, right('notes', 'private'))
    const before = await contexts.access(env, id)
    expect(await contexts.as(agent).revision(env, id, 1)).toMatchObject({ value: { revision: 1, entries: [] } })
    // Den Inhalt von Revision 1 zurückholen ergibt eine neue Revision; die Rechte bleiben die heutigen.
    expect(await own.update(env, id, edit(notes.id, 'Notiz', 2))).toMatchObject({ value: { revision: 3 } })
    expect(await contexts.access(env, id)).toEqual(before)
    expect(await contexts.as(agent).read(env, id)).toMatchObject({ value: { revision: 3, entries: [] } })
  })

  it('Schreibziel und zusätzliche Quelle: dieselben Abschnittsrechte, die Quelle bleibt schreibgeschützt', async () => {
    const { contexts, id } = await setup('session', 'source')
    await contexts.setSectionRight(env, id, right('notes', 'edit'))
    const view = contexts.as(agent)
    expect(await view.read(env, id)).toMatchObject({ value: { entries: [notes] } })
    expect(await view.update(env, id, edit(notes.id, 'x'))).toEqual(denied('source-read-only'))
    expect(await view.check(env, id, 'suggest', 'notes')).toEqual(denied('source-read-only'))
    expect(await view.check(env, id, 'read', 'personal')).toEqual(denied('private'))
  })

  it('Einstellungen anderer Stände bleiben unverändert', async () => {
    const { contexts, own, id, grant } = await setup()
    const other = await own.create(env, {
      operationId: crypto.randomUUID(),
      title: 'Anderer Stand',
      entries: [{ ...notes, id: crypto.randomUUID() }],
      provenance: { origin: 'user' }
    })
    if (!('value' in other)) throw new Error('nicht angelegt')
    await contexts.setSectionRight(env, other.value.id, right('notes', 'suggest', { export: true }))
    await contexts.grant(env, other.value.id, { scope: 'durable', use: 'target', recipient: agent })
    const before = await contexts.access(env, other.value.id)
    await contexts.setSectionRight(env, id, right('notes', 'private'))
    await contexts.setSectionRight(env, id, right('personal', 'edit'))
    await contexts.revoke(env, id, grant.id)
    expect(await contexts.access(env, other.value.id)).toEqual(before)
    expect(await contexts.revoke(env, other.value.id, grant.id)).toEqual({ reason: 'not-found' })
  })

  it('externe Terminals, Unteragenten und unbekannte Sessions bleiben gesperrt', async () => {
    const { contexts, id } = await setup()
    for (const cause of ['external-terminal', 'sub-agent', 'unknown-session'] as const) {
      const view = contexts.as({ kind: 'unclear', cause })
      expect(await view.read(env, id)).toEqual(denied('unclear-identity'))
      expect(await view.history(env, id)).toEqual(denied('unclear-identity'))
      expect(await view.update(env, id, edit(notes.id, 'x'))).toEqual(denied('unclear-identity'))
      expect(await view.list(env)).toEqual({ value: [] })
    }
  })

  it('Entwürfe und Anlegen bleiben beim Nutzer', async () => {
    const { contexts, id } = await setup()
    const view = contexts.as(agent)
    expect(await view.drafts(env, id)).toEqual(denied('user-only'))
    expect(
      await view.create(env, {
        operationId: crypto.randomUUID(),
        title: 'x',
        entries: [],
        provenance: { origin: 'user' }
      })
    ).toEqual(denied('user-only'))
  })

  it('ein Widerruf ist endgültig: erneutes Widerrufen behält den Zeitpunkt, eine neue Freigabe hat eine neue ID', async () => {
    const { contexts, id, grant, tick } = await setup()
    const first = await contexts.revoke(env, id, grant.id)
    tick()
    expect(await contexts.revoke(env, id, grant.id)).toEqual(first)
    const again = await contexts.grant(env, id, { scope: 'session', use: 'target', recipient: agent })
    if (!('value' in again)) throw new Error('nicht freigegeben')
    expect(again.value.revoked).toBeUndefined()
    expect(again.value.id).not.toBe(grant.id)
    expect(await contexts.as(agent).read(env, id)).toMatchObject({ value: { entries: [notes] } })
  })
  it('vergleicht und stellt mit heutigen Rechten her, unter der Herkunft des Agenten (Ticket 56)', async () => {
    const { contexts, own, id, tick } = await setup()
    await contexts.setSectionRight(env, id, right('notes', 'edit'))
    const changed = await own.update(env, id, edit(notes.id, 'Neu'))
    if (!('value' in changed)) throw new Error('nicht geändert')
    tick()
    const view = contexts.as(agent)
    expect(await view.compare(env, id, 1, 2)).toMatchObject({
      value: { from: { entries: [notes] }, to: { entries: [{ ...notes, text: 'Neu' }] } }
    })
    const restore = {
      operationId: crypto.randomUUID(),
      base: 2,
      from: 1,
      selection: {},
      provenance: { origin: 'user' as const }
    }
    expect(await view.restore(env, id, restore)).toMatchObject({ value: { revision: 3, entries: [notes] } })
    expect(await own.history(env, id)).toMatchObject({
      value: [{}, {}, { revision: 3, origin: 'agent', author: 'codex', sourceSession: 's1' }]
    })
    // Der private Abschnitt blieb unberührt, und Meilensteine benennt nur der Nutzer.
    expect(await own.read(env, id)).toMatchObject({ value: { entries: [notes, personal] } })
    expect(await view.mark(env, id, 1, 'Agent')).toEqual(denied('user-only'))
    expect(await view.milestones(env, id)).toEqual({ value: [] })
  })
})
