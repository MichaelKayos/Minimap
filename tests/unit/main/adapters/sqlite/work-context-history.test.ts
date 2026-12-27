import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { workContextClient, type WorkContextStore } from '@src/main/ports/work-context-store'
import { workContextDatabase } from '@src/main/adapters/sqlite/work-context-worker'
import { SCHEMA_STEPS, type SchemaSteps } from '@src/main/adapters/sqlite/work-context-schema'
import type { AgentRecipient } from '@src/shared/work-contexts/access'
import type { EntryChange, Provenance } from '@src/shared/work-contexts/entries'
import type { RestoreSelection } from '@src/shared/work-contexts/history'
import { legacyStore } from './legacy-store'

const facts = { kind: 'git', path: '/p/main', folder: 'f', anchor: 'g', anchorPath: '/p/main/.git' } as const
const user: Provenance = { origin: 'user' }
const other: Provenance = { origin: 'agent', author: 'Claude', sourceSession: 'session-b' }
const agent: AgentRecipient = { kind: 'agent', session: 's1', instance: 'codex', agent: 'codex', account: 'konto' }
const uuid = () => crypto.randomUUID()
const ids = { ziel: uuid(), unit: uuid(), e2e: uuid(), neu: uuid(), entscheidung: uuid() }

function storeAt(path: string, steps: SchemaSteps = SCHEMA_STEPS) {
  const execute = workContextDatabase(path, steps)
  let clock = 1000
  return workContextClient(
    async (request) => execute(structuredClone(request)),
    () => clock++
  )
}
function value<T>(reply: { value: T } | { reason: string }): T {
  if (!('value' in reply)) throw new Error(reply.reason)
  return reply.value
}
const edit = (id: string, text: string): EntryChange => ({ kind: 'edit', id, text })
const texts = (entries: { section: string; text: string }[]) => entries.map(({ section, text }) => `${section}:${text}`)

// Ein Bestand anlegen und öffnen dauert unter Windows in CI länger als 5 s (bis 8 s gemessen).
describe('Versionen vergleichen und wiederherstellen (Ticket 56)', { timeout: 30_000 }, () => {
  let directory: string
  let path: string
  let store: WorkContextStore
  let projectId: string
  let id: string

  async function change(base: number, changes: EntryChange[], provenance = user, title?: string) {
    return value(
      await store.update(projectId, id, { operationId: uuid(), base, changes, provenance, ...(title && { title }) })
    )
  }
  const restoring = (base: number, from: number, selection: RestoreSelection = {}, operationId = uuid()) => ({
    operationId,
    base,
    from,
    selection,
    provenance: user
  })

  /** V1 bis V4: V3 hat grüne Tests, V4 ändert einen Test, löscht einen, legt einen an und ändert die Notizen. */
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'minimap-versionen-'))
    path = join(directory, 'work-contexts.sqlite')
    store = storeAt(path)
    const bound = value(await store.bind(facts))
    if (bound.kind !== 'bound') throw new Error('nicht gebunden')
    projectId = bound.projectId
    const entries = [
      { id: ids.ziel, section: 'notes', text: 'Ziel' },
      { id: ids.unit, section: 'tests', text: 'Unit offen' },
      { id: ids.e2e, section: 'tests', text: 'E2E grün' }
    ]
    id = value(await store.create(projectId, { operationId: uuid(), title: 'Stand', entries, provenance: user })).id
    await change(1, [edit(ids.ziel, 'Ziel 2')])
    await change(2, [edit(ids.unit, 'Unit grün')])
    await change(
      3,
      [
        edit(ids.unit, 'Unit rot'),
        { kind: 'remove', id: ids.e2e },
        { kind: 'add', entry: { id: ids.neu, section: 'tests', text: 'Neu in V4' } },
        edit(ids.ziel, 'Ziel 4'),
        { kind: 'add', entry: { id: ids.entscheidung, section: 'decisions', text: 'SQLite' } }
      ],
      user,
      'Stand V4'
    )
  })
  afterEach(async () => {
    await store.close()
    await rm(directory, { force: true, recursive: true })
  })

  it('stellt nur die Tests aus V3 über V4 her: V5 behält alle anderen Inhalte von V4', async () => {
    const v3 = value(await store.revision(projectId, id, 3))
    const v4 = value(await store.revision(projectId, id, 4))
    const v5 = value(await store.restore(projectId, id, restoring(4, 3, { sections: ['tests'] })))
    expect(v5).toMatchObject({ revision: 5, title: 'Stand V4', conflicts: [] })
    expect(texts(v5.entries)).toEqual(['notes:Ziel 4', 'tests:Unit grün', 'tests:E2E grün', 'decisions:SQLite'])
    // Die Historie bleibt: V3 und V4 lesen sich unverändert.
    expect(value(await store.revision(projectId, id, 3))).toEqual(v3)
    expect(value(await store.revision(projectId, id, 4))).toEqual(v4)
    expect(value(await store.history(projectId, id)).map(({ revision }) => revision)).toEqual([1, 2, 3, 4, 5])
  })

  it('stellt einzelne Einträge nach ihrer ID her', async () => {
    const v5 = value(await store.restore(projectId, id, restoring(4, 3, { entries: [ids.e2e] })))
    expect(texts(v5.entries)).toEqual([
      'notes:Ziel 4',
      'tests:Unit rot',
      'tests:E2E grün',
      'tests:Neu in V4',
      'decisions:SQLite'
    ])
  })

  it('erzeugt auch bei voller Wiederherstellung eine neue Fassung samt Name', async () => {
    const v5 = value(await store.restore(projectId, id, restoring(4, 1)))
    const v1 = value(await store.revision(projectId, id, 1))
    expect(v5).toMatchObject({ revision: 5, title: 'Stand' })
    expect(v5.entries).toEqual(v1.entries)
    expect(value(await store.history(projectId, id))).toHaveLength(5)
  })

  it('liefert bei Wiederholung derselben Vorgangs-ID das vorhandene Ergebnis ohne neue Revision', async () => {
    const operationId = uuid()
    await store.restore(projectId, id, restoring(4, 3, { sections: ['tests'] }, operationId))
    const again = value(await store.restore(projectId, id, restoring(4, 3, { sections: ['tests'] }, operationId)))
    expect(again.revision).toBe(5)
    expect(await store.restore(projectId, id, restoring(4, 2, { sections: ['tests'] }, operationId))).toEqual({
      reason: 'operation-reused'
    })
  })

  it('führt gleichzeitig geänderte Einträge durch die Konfliktprüfung', async () => {
    // Ein Agent ändert einen Test, während der Nutzer V3 gegen die gesehene V4 wiederherstellt.
    await change(4, [edit(ids.unit, 'Unit gelb')], other)
    const v6 = value(await store.restore(projectId, id, restoring(4, 3, { sections: ['tests'] })))
    expect(v6.revision).toBe(6)
    expect(texts(v6.entries)).toEqual(['notes:Ziel 4', 'tests:Unit gelb', 'tests:E2E grün', 'decisions:SQLite'])
    expect(v6.conflicts).toEqual([
      expect.objectContaining({ entryId: ids.unit, kept: 5, proposal: { kind: 'edit', text: 'Unit grün' } })
    ])
  })

  it('lehnt eine Fassung nach der gesehenen Basis und eine unbekannte Basis ab', async () => {
    expect(await store.restore(projectId, id, restoring(3, 4))).toEqual({ reason: 'invalid' })
    expect(await store.restore(projectId, id, restoring(9, 3))).toEqual({ reason: 'invalid' })
  })

  it('vergleicht zwei beliebige Fassungen samt Urheber und Zeitpunkt', async () => {
    await change(4, [edit(ids.unit, 'Unit gelb')], other)
    const { from, to } = value(await store.compare(projectId, id, 2, 5))
    expect(from).toMatchObject({ revision: 2, origin: 'user', created: expect.any(Number) })
    expect(to).toMatchObject({ revision: 5, origin: 'agent', author: 'Claude', sourceSession: 'session-b' })
    expect(texts(from.entries)).toEqual(['notes:Ziel 2', 'tests:Unit offen', 'tests:E2E grün'])
    expect(texts(to.entries)).toEqual(['notes:Ziel 4', 'tests:Unit gelb', 'tests:Neu in V4', 'decisions:SQLite'])
    expect(await store.compare(projectId, id, 2, 9)).toEqual({ reason: 'not-found' })
  })

  it('findet einen Meilenstein nach weiteren Änderungen und Neustart wieder', async () => {
    value(await store.mark(projectId, id, 3, 'Tests grün'))
    await change(4, [edit(ids.ziel, 'Ziel 5')])
    await change(5, [edit(ids.ziel, 'Ziel 6')])
    await store.close()
    store = storeAt(path)
    expect(value(await store.milestones(projectId, id))).toEqual([
      { revision: 3, name: 'Tests grün', created: expect.any(Number) }
    ])
    const { from } = value(await store.compare(projectId, id, 3, 6))
    expect(texts(from.entries)).toEqual(['notes:Ziel 2', 'tests:Unit grün', 'tests:E2E grün'])
    // Neu benennen ersetzt den Namen; der Zeitpunkt des Meilensteins bleibt.
    const [first] = value(await store.milestones(projectId, id))
    expect(value(await store.mark(projectId, id, 3, '  Freigabe  '))).toEqual([
      { revision: 3, name: 'Freigabe', created: first?.created }
    ])
    expect(await store.mark(projectId, id, 9, 'Fehlt')).toEqual({ reason: 'not-found' })
    expect(await store.mark(projectId, id, 3, '   ')).toEqual({ reason: 'invalid' })
  })

  describe('mit heutigen Rechten eines Agenten', () => {
    const as = { recipient: agent, at: 10_000_000 }
    let grantId: string
    beforeEach(async () => {
      value(
        await store.setSectionRight(projectId, id, { section: 'tests', role: 'edit', confirm: false, export: true })
      )
      value(
        await store.setSectionRight(projectId, id, { section: 'decisions', role: 'read', confirm: false, export: true })
      )
      grantId = value(await store.grant(projectId, id, { scope: 'session', use: 'target', recipient: agent })).id
    })

    it('zeigt im Vergleich keine Einträge privater Abschnitte, auch in früheren Fassungen', async () => {
      const { from, to } = value(await store.compare(projectId, id, 1, 4, as))
      expect(texts(from.entries)).toEqual(['tests:Unit offen', 'tests:E2E grün'])
      expect(texts(to.entries)).toEqual(['tests:Unit rot', 'tests:Neu in V4', 'decisions:SQLite'])
    })

    it('stellt nur lesbare Abschnitte her; private bleiben, wie sie sind', async () => {
      const v5 = value(await store.restore(projectId, id, restoring(4, 3, { sections: ['tests', 'notes'] }), as))
      expect(texts(v5.entries)).toEqual(['tests:Unit grün', 'tests:E2E grün', 'decisions:SQLite'])
      expect(value(await store.history(projectId, id)).at(-1)).toMatchObject({ revision: 5, origin: 'user' })
      const all = value(await store.read(projectId, id))
      expect(all.title).toBe('Stand V4')
      expect(texts(all.entries)).toEqual(['notes:Ziel 4', 'tests:Unit grün', 'tests:E2E grün', 'decisions:SQLite'])
    })

    it('weist eine volle Wiederherstellung ab, die einen nur lesbaren Abschnitt ändern würde', async () => {
      expect(await store.restore(projectId, id, restoring(4, 3), as)).toEqual({ reason: 'denied', cause: 'read-only' })
      expect(value(await store.read(projectId, id)).revision).toBe(4)
    })

    it('verweigert Vergleich, Wiederherstellung und Meilensteine nach dem Widerruf', async () => {
      value(await store.revoke(projectId, id, grantId))
      const revoked = { reason: 'denied', cause: 'revoked' }
      expect(await store.compare(projectId, id, 3, 4, as)).toEqual(revoked)
      expect(await store.restore(projectId, id, restoring(4, 3, { sections: ['tests'] }), as)).toEqual(revoked)
      expect(await store.milestones(projectId, id, as)).toEqual(revoked)
      expect(value(await store.read(projectId, id)).revision).toBe(4)
    })

    it('lässt Meilensteine nur den Nutzer benennen', async () => {
      expect(await store.mark(projectId, id, 3, 'Agent', as)).toEqual({ reason: 'denied', cause: 'user-only' })
      expect(value(await store.mark(projectId, id, 3, 'Nutzer', { recipient: { kind: 'user' }, at: 1 }))).toHaveLength(
        1
      )
    })
  })

  it.each([2, 3, 4])(
    'hebt einen Bestand der Fassung %i über alle Schritte an; Meilensteine gehen danach',
    async (version) => {
      const old = join(directory, `fassung-${version}.sqlite`)
      // Alte Fassungen legt SQL an: Der heutige Code schreibt schon Spalten späterer Schritte (57).
      const seeded = legacyStore(old, SCHEMA_STEPS.slice(0, version), facts, [
        { id: ids.ziel, section: 'notes', text: 'Ziel' }
      ])
      const after = storeAt(old)
      const bound = { projectId: seeded.projectId }
      const context = { id: seeded.id }
      expect(value(await after.read(bound.projectId, context.id))).toMatchObject({ title: 'Stand', revision: 1 })
      expect(value(await after.milestones(bound.projectId, context.id))).toEqual([])
      expect(value(await after.mark(bound.projectId, context.id, 1, 'Anfang'))).toEqual([
        { revision: 1, name: 'Anfang', created: expect.any(Number) }
      ])
      await after.close()
    }
  )
})
