import { describe, expect, it } from 'vitest'
import { createWorkContexts } from '@src/main/work-contexts'
import type { FactFiles } from '@src/main/work-contexts/checkout-facts'
import type { AgentRecipient } from '@src/shared/work-contexts/access'
import type { EntryChange } from '@src/shared/work-contexts/entries'
import { SECTION_KINDS } from '@src/shared/work-contexts/templates'
import { toggleTask } from '@src/shared/work-contexts/tasks'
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
const codex: AgentRecipient = { kind: 'agent', session: 's1', instance: 'codex', agent: 'codex', account: 'konto-a' }
const claude: AgentRecipient = { kind: 'agent', session: 's2', instance: 'claude', agent: 'claude', account: 'konto-b' }
const decision = { id: 'c3a1b2d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d', section: 'decisions', text: 'SQLite' }
const task = { id: 'a1b2c3d4-0000-4000-8000-000000000001', section: 'open-tasks', text: 'P1 Prüfen' }
const denied = (cause: string) => ({ reason: 'denied', cause })
const valueOf = <T>(reply: { value: T } | object): T => {
  if (!('value' in reply)) throw new Error(JSON.stringify(reply))
  return reply.value
}
const add = (section: string, text = 'neu'): EntryChange => ({
  kind: 'add',
  entry: { id: crypto.randomUUID(), section, text }
})
const contribution = (changes: EntryChange[], base = 1, propose?: boolean) => ({
  operationId: crypto.randomUUID(),
  base,
  changes,
  ...(propose === undefined ? {} : { propose })
})
const accepting = () => ({ operationId: crypto.randomUUID() })

/** Ein Stand nach der Vorlage „feature“, freigegeben für Codex und Claude als Schreibziel. */
async function setup(use: 'target' | 'source' = 'target') {
  let clock = 1000
  const contexts = createWorkContexts(
    memoryWorkContextStore(() => clock),
    files,
    () => clock
  )
  const own = contexts.as(user)
  const made = valueOf(
    await own.create(env, {
      operationId: crypto.randomUUID(),
      title: 'Stand',
      entries: [decision, task],
      provenance: { origin: 'user' },
      template: 'feature'
    })
  )
  for (const recipient of [codex, claude])
    valueOf(await contexts.grant(env, made.id, { scope: 'session', use, recipient }))
  clock += 10
  return { contexts, own, id: made.id, tick: () => (clock += 10) }
}

describe('Vorschläge und direkte Beiträge der Agenten (M15, Ticket 61)', () => {
  it('führt bei Standardrechten nur erledigte Aufgaben, Dateien und Tests direkt nach, alles andere wird Vorschlag', async () => {
    const { contexts, own, id } = await setup()
    const ways: Record<string, string> = {}
    let base = 1
    for (const section of SECTION_KINDS) {
      const result = valueOf(await contexts.as(codex).contribute(env, id, contribution([add(section)], base)))
      ways[section] = result.applied ? 'direkt' : 'Vorschlag'
      base = result.revision
    }
    expect(ways).toEqual({
      goal: 'Vorschlag',
      requirements: 'Vorschlag',
      decisions: 'Vorschlag',
      architecture: 'Vorschlag',
      'done-tasks': 'direkt',
      'open-tasks': 'Vorschlag',
      blockers: 'Vorschlag',
      discarded: 'Vorschlag',
      files: 'direkt',
      tests: 'direkt',
      'next-steps': 'Vorschlag'
    })
    expect(valueOf(await own.read(env, id)).revision).toBe(4)
    const { suggestions } = valueOf(await contexts.contributions(env, id))
    expect(suggestions.map(({ section }) => section)).toEqual(
      SECTION_KINDS.filter((kind) => !['done-tasks', 'files', 'tests'].includes(kind))
    )
    expect(suggestions[0]).toMatchObject({ author: 'codex', sourceSession: 's1', base: 1 })
  })

  it('Vorschlagen und Ablehnen lassen Inhalt, Version und Historie unverändert', async () => {
    const { contexts, own, id } = await setup()
    const before = valueOf(await own.read(env, id))
    const history = valueOf(await own.history(env, id))
    const edit: EntryChange = { kind: 'edit', id: decision.id, text: 'Postgres' }
    const { suggestions } = valueOf(await contexts.as(codex).contribute(env, id, contribution([edit])))
    expect(suggestions).toEqual([expect.objectContaining({ entryId: decision.id, change: { ...edit, base: 1 } })])
    expect(valueOf(await own.read(env, id))).toEqual(before)
    expect(await contexts.reject(env, id, suggestions[0]!.id)).toEqual({ value: true })
    expect(valueOf(await own.read(env, id))).toEqual(before)
    expect(valueOf(await own.history(env, id))).toEqual(history)
    expect(valueOf(await contexts.contributions(env, id)).suggestions).toEqual([])
    // Ablehnen zurücknehmen: Der Vorschlag ist wieder offen.
    expect(await contexts.reopenSuggestion(env, id, suggestions[0]!.id)).toEqual({ value: true })
    expect(valueOf(await contexts.contributions(env, id)).suggestions).toHaveLength(1)
  })

  it('entscheidet zwei Vorschläge verschiedener Agenten unabhängig und behält die Herkunft', async () => {
    const { contexts, own, id } = await setup()
    const first = valueOf(await contexts.as(codex).contribute(env, id, contribution([add('decisions', 'Worker')])))
    const second = valueOf(await contexts.as(claude).contribute(env, id, contribution([add('decisions', 'Prozess')])))
    expect(await contexts.reject(env, id, second.suggestions[0]!.id)).toEqual({ value: true })
    const accepted = valueOf(await contexts.accept(env, id, first.suggestions[0]!.id, accepting()))
    expect(accepted.entries.filter(({ section }) => section === 'decisions').map(({ text }) => text)).toEqual([
      'SQLite',
      'Worker'
    ])
    expect(valueOf(await own.history(env, id)).at(-1)).toMatchObject({
      origin: 'agent',
      author: 'codex',
      sourceSession: 's1'
    })
    const { origins } = valueOf(await contexts.contributions(env, id))
    expect(origins).toEqual([expect.objectContaining({ origin: 'agent', author: 'codex', revision: 2 })])
  })

  it('prüft bei der Annahme die Basis erneut; Kombinieren schreibt auf der gesehenen Fassung als Nutzer', async () => {
    const { contexts, own, id } = await setup()
    const edit = (text: string): EntryChange => ({ kind: 'edit', id: decision.id, text })
    const one = valueOf(await contexts.as(codex).contribute(env, id, contribution([edit('Postgres')])))
    const two = valueOf(await contexts.as(claude).contribute(env, id, contribution([edit('DuckDB')])))
    expect(valueOf(await contexts.accept(env, id, one.suggestions[0]!.id, accepting())).revision).toBe(2)
    expect(await contexts.accept(env, id, two.suggestions[0]!.id, accepting())).toEqual({ reason: 'stale' })
    expect(valueOf(await contexts.contributions(env, id)).suggestions).toHaveLength(1)
    const combined = { operationId: crypto.randomUUID(), combined: { text: 'Postgres, später DuckDB', base: 2 } }
    const written = valueOf(await contexts.accept(env, id, two.suggestions[0]!.id, combined))
    expect(written.entries.find(({ id: entry }) => entry === decision.id)?.text).toBe('Postgres, später DuckDB')
    expect(valueOf(await own.history(env, id)).at(-1)).toMatchObject({ origin: 'user' })
    // Eine Wiederholung nach verlorener Antwort ergibt keine weitere Revision.
    expect(valueOf(await contexts.accept(env, id, two.suggestions[0]!.id, combined)).revision).toBe(3)
    expect(await contexts.accept(env, id, two.suggestions[0]!.id, accepting())).toEqual({ reason: 'stale' })
  })

  it('prüft bei der Annahme die heutigen Rechte und den Zustand erneut', async () => {
    const { contexts, own, id } = await setup()
    const propose = async (who: AgentRecipient) =>
      valueOf(await contexts.as(who).contribute(env, id, contribution([add('decisions')]))).suggestions[0]!.id
    const revoked = await propose(codex)
    const grants = valueOf(await contexts.access(env, id)).grants
    valueOf(await contexts.revoke(env, id, grants.find(({ agent }) => agent === 'codex')!.id))
    expect(await contexts.accept(env, id, revoked, accepting())).toEqual(denied('revoked'))
    const readOnly = await propose(claude)
    valueOf(
      await contexts.setSectionRight(env, id, { section: 'decisions', role: 'read', confirm: true, export: true })
    )
    expect(await contexts.accept(env, id, readOnly, accepting())).toEqual(denied('read-only'))
    valueOf(
      await contexts.setSectionRight(env, id, { section: 'decisions', role: 'suggest', confirm: true, export: true })
    )
    valueOf(await contexts.setState(env, id, 'pause'))
    expect(await contexts.accept(env, id, readOnly, accepting())).toEqual(denied('paused'))
    valueOf(await contexts.setState(env, id, 'complete'))
    expect(await contexts.accept(env, id, readOnly, accepting())).toEqual(denied('closed'))
    expect(await contexts.reject(env, id, readOnly)).toEqual(denied('closed'))
    valueOf(await contexts.setState(env, id, 'resume'))
    expect(valueOf(await contexts.accept(env, id, readOnly, accepting())).revision).toBe(2)
    expect(valueOf(await own.read(env, id)).entries).toHaveLength(3)
  })

  it('in Pause und nach Abschluss nimmt der Bestand keine Beiträge der Agenten an', async () => {
    const { contexts, id } = await setup()
    valueOf(await contexts.setState(env, id, 'pause'))
    const view = contexts.as(codex)
    expect(await view.contribute(env, id, contribution([add('tests')]))).toEqual(denied('paused'))
    expect(await view.contribute(env, id, contribution([add('decisions')]))).toEqual(denied('paused'))
    valueOf(await contexts.setState(env, id, 'complete'))
    expect(await view.contribute(env, id, contribution([add('tests')]))).toEqual(denied('closed'))
    expect(valueOf(await contexts.contributions(env, id)).suggestions).toEqual([])
  })

  it('eine zusätzliche Quelle bleibt schreibgeschützt, auch bei Bearbeiten ohne Bestätigungspflicht', async () => {
    const { contexts, own, id } = await setup('source')
    const view = contexts.as(codex)
    expect(await view.contribute(env, id, contribution([add('tests')]))).toEqual(denied('source-read-only'))
    expect(await view.contribute(env, id, contribution([add('decisions')]))).toEqual(denied('source-read-only'))
    expect(await view.contribute(env, id, contribution([add('tests')], 1, true))).toEqual(denied('source-read-only'))
    expect(valueOf(await own.read(env, id)).revision).toBe(1)
  })

  it('lehnt einen Beitrag ganz ab, wenn eine Änderung nicht erlaubt ist, und schreibt dann nichts', async () => {
    const { contexts, own, id } = await setup()
    const view = contexts.as(codex)
    valueOf(
      await contexts.setSectionRight(env, id, { section: 'blockers', role: 'read', confirm: true, export: false })
    )
    const mixed = contribution([add('tests'), add('decisions'), add('blockers')])
    expect(await view.contribute(env, id, mixed)).toEqual(denied('read-only'))
    expect(await view.contribute(env, id, contribution([add('privat')]))).toEqual(denied('private'))
    expect(valueOf(await own.read(env, id)).revision).toBe(1)
    expect(valueOf(await contexts.contributions(env, id)).suggestions).toEqual([])
    expect(await contexts.as({ kind: 'unclear', cause: 'sub-agent' }).contribute(env, id, mixed)).toEqual(
      denied('unclear-identity')
    )
    expect(await own.contribute(env, id, mixed)).toEqual({ reason: 'invalid' })
  })

  it('wirkt mit derselben Vorgangs-ID einmal; derselbe Vorgang mit anderem Inhalt wird abgewiesen', async () => {
    const { contexts, own, id } = await setup()
    const view = contexts.as(codex)
    const once = contribution([add('tests', 'grün'), add('decisions', 'Worker')])
    const first = valueOf(await view.contribute(env, id, once))
    expect(first).toMatchObject({ revision: 2, applied: 1, suggestions: [{ section: 'decisions' }] })
    expect(valueOf(await view.contribute(env, id, once))).toEqual(first)
    expect(await view.contribute(env, id, { ...once, changes: [add('tests')] })).toEqual({
      reason: 'operation-reused'
    })
    expect(valueOf(await own.read(env, id)).revision).toBe(2)
    expect(valueOf(await contexts.contributions(env, id)).suggestions).toHaveLength(1)
    // Derselbe Vorgang an einem anderen Stand: abgewiesen, nicht als Speicherfehler.
    const other = valueOf(
      await own.create(env, {
        operationId: crypto.randomUUID(),
        title: 'Anderer',
        entries: [],
        provenance: { origin: 'user' },
        template: 'feature'
      })
    )
    const proposals = contribution([add('decisions')])
    valueOf(await view.contribute(env, id, proposals))
    // Eine Zielfreigabe am anderen Stand löst die bisherige der Session ab (D12).
    valueOf(await contexts.grant(env, other.id, { scope: 'session', use: 'target', recipient: codex }))
    expect(await view.contribute(env, other.id, proposals)).toEqual({ reason: 'operation-reused' })
  })

  it('Bearbeiten schließt Vorschlagen ein; mit Bestätigungspflicht wird auch Bearbeiten ein Vorschlag', async () => {
    const { contexts, own, id } = await setup()
    const view = contexts.as(codex)
    expect(valueOf(await view.contribute(env, id, contribution([add('tests')], 1, true)))).toMatchObject({
      applied: 0,
      suggestions: [{ section: 'tests' }]
    })
    valueOf(await contexts.setSectionRight(env, id, { section: 'tests', role: 'edit', confirm: true, export: false }))
    expect(valueOf(await view.contribute(env, id, contribution([add('tests')])))).toMatchObject({
      applied: 0,
      suggestions: [{ section: 'tests' }]
    })
    // Bewusst erlaubtes direktes Bearbeiten auch für Architektur (D21).
    valueOf(
      await contexts.setSectionRight(env, id, { section: 'architecture', role: 'edit', confirm: false, export: false })
    )
    expect(valueOf(await view.contribute(env, id, contribution([add('architecture')])))).toMatchObject({ applied: 1 })
    expect(valueOf(await own.read(env, id)).revision).toBe(2)
  })

  it('kennzeichnet Testergebnisse des Agenten als Angabe, nie als Messung von Minimap', async () => {
    const { contexts, own, id } = await setup()
    const claimed = add('tests', '42 Tests grün')
    const { revision } = valueOf(await contexts.as(codex).contribute(env, id, contribution([claimed])))
    valueOf(
      await own.update(env, id, {
        ...contribution([add('tests', 'von Hand')], revision),
        provenance: { origin: 'user' }
      })
    )
    const { origins } = valueOf(await contexts.contributions(env, id))
    expect(origins).toEqual([
      { entry: 'entry' in claimed ? claimed.entry.id : '', origin: 'agent', author: 'codex', revision: 2 }
    ])
    // Auch eine mitgegebene technische Herkunft gilt für einen Agenten nicht.
    const forged = { ...contribution([add('tests', 'gefälscht')], 3), provenance: { origin: 'system' as const } }
    valueOf(await contexts.as(codex).update(env, id, forged))
    expect(valueOf(await contexts.contributions(env, id)).origins.map(({ origin }) => origin)).toEqual([
      'agent',
      'agent'
    ])
  })

  it('Erledigen einer Aufgabe bei Standardrechten: der neue erledigte Eintrag gilt, das Entfernen bleibt Vorschlag', async () => {
    const { contexts, own, id } = await setup()
    const changes = toggleTask(task)
    const result = valueOf(await contexts.as(codex).contribute(env, id, contribution(changes)))
    expect(result).toMatchObject({ applied: 1, suggestions: [{ section: 'open-tasks', change: { kind: 'remove' } }] })
    const content = valueOf(await own.read(env, id))
    expect(content.entries.map(({ section }) => section)).toEqual(['decisions', 'open-tasks', 'done-tasks'])
    valueOf(await contexts.accept(env, id, result.suggestions[0]!.id, accepting()))
    expect(valueOf(await own.read(env, id)).entries.map(({ section }) => section)).toEqual(['decisions', 'done-tasks'])
  })
})
