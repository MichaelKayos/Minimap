import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { workContextClient, type WorkContextStore } from '@src/main/ports/work-context-store'
import { workContextDatabase } from '@src/main/adapters/sqlite/work-context-worker'
import { SCHEMA_STEPS } from '@src/main/adapters/sqlite/work-context-schema'
import { DELETION_PLAN, TOMBSTONE_TABLES } from '@src/main/adapters/sqlite/work-context-deletion'
import type { CheckoutFacts } from '@src/shared/work-contexts/binding'
import type { AgentRecipient } from '@src/shared/work-contexts/access'
import { textDigest } from '@src/shared/work-contexts/base-context'
import { earlierSources } from '@src/shared/work-contexts/sources'
import { factKey } from '@src/shared/work-contexts/events'
import { legacyStore } from './legacy-store'

const facts: CheckoutFacts = { kind: 'git', path: '/a/main', folder: 'f-a', anchor: 'g-a', anchorPath: '/a/main/.git' }
const SECRET = 'Geheimnis-7f3a9c-vertraulich'
const entry = { id: '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a01', section: 'notes', text: SECRET }
const agent: AgentRecipient = { kind: 'agent', session: 's1', instance: 'codex', agent: 'codex', account: 'konto-a' }

function storeAt(path: string): WorkContextStore {
  const execute = workContextDatabase(path)
  let now = 1000
  return workContextClient(
    async (request) => execute(structuredClone(request)),
    () => now++
  )
}
const valueOf = <T>(reply: { value: T } | object): T => {
  if (!('value' in reply)) throw new Error(JSON.stringify(reply))
  return reply.value
}

async function project(store: WorkContextStore) {
  const bound = valueOf(await store.bind(facts))
  if (bound.kind !== 'bound') throw new Error('nicht gebunden')
  return bound.projectId
}
async function made(store: WorkContextStore, projectId: string, title: string, operationId = crypto.randomUUID()) {
  const entries = [{ ...entry, id: crypto.randomUUID(), text: `${SECRET} ${title}` }]
  return valueOf(await store.create(projectId, { operationId, title, entries, provenance: { origin: 'user' } }))
}

/** Alle Tabellen mit Spalte `contextId` oder Fremdschlüssel auf `contexts`, nach dem Schema der Schritte. */
function referencing(): Map<string, string> {
  const db = new DatabaseSync(':memory:')
  try {
    for (const sql of SCHEMA_STEPS.flat()) db.exec(sql)
    const tables = db
      .prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%'")
      .all()
      .map((row) => String(row['name']))
    const found = new Map<string, string>()
    for (const table of tables) {
      for (const column of db.prepare('SELECT name FROM pragma_table_info(?)').all(table))
        if (column['name'] === 'contextId') found.set(table, 'contextId')
      for (const key of db.prepare('SELECT "table",[from] FROM pragma_foreign_key_list(?)').all(table))
        if (key['table'] === 'contexts') found.set(table, String(key['from']))
    }
    return found
  } finally {
    db.close()
  }
}

/** Zeilen je Tabelle mit Bezug auf den Stand, ohne den Löschstand; dazu verletzte Fremdschlüssel. */
function remnants(path: string, id: string) {
  const db = new DatabaseSync(path, { readOnly: true })
  try {
    const rows = [...referencing()]
      .filter(([table]) => !TOMBSTONE_TABLES.includes(table))
      .flatMap(([table, key]) =>
        db.prepare(`SELECT count(*) AS n FROM ${table} WHERE ${key}=?`).get(id)?.['n'] ? [table] : []
      )
    return { rows, broken: db.prepare('PRAGMA foreign_key_check').all() }
  } finally {
    db.close()
  }
}

// Ein Bestand anlegen und öffnen dauert unter Windows in CI länger als 5 s (bis 8 s gemessen).
describe('Endgültiges Löschen im Bestand (Ticket 72)', { timeout: 30_000 }, () => {
  let directory: string
  let path: string
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'minimap-work-context-deletion-'))
    path = join(directory, 'db.sqlite')
  })
  afterEach(async () => {
    await rm(directory, { force: true, recursive: true })
  })

  it('erfasst jede Tabelle mit Bezug auf einen Stand; eine neue ohne Eintrag lässt diesen Test scheitern', () => {
    const planned = new Map(DELETION_PLAN.map((step) => [step.table, step.column]))
    const missing = [...referencing()].filter(
      ([table, column]) => !TOMBSTONE_TABLES.includes(table) && planned.get(table) !== column
    )
    expect(missing).toEqual([])
    expect(DELETION_PLAN.at(-1)?.table).toBe('contexts')
  })

  it('entfernt in jeder Tabelle die Zeilen des Stands und lässt die eines anderen Stands stehen', async () => {
    const store = storeAt(path)
    const projectId = await project(store)
    const gone = await made(store, projectId, 'Weg')
    const kept = await made(store, projectId, 'Bleibt')
    // Je Tabelle eine Zeile für beide Stände, ohne Fremdschlüssel: Auch eine künftige Tabelle bekommt eine.
    const raw = new DatabaseSync(path)
    raw.exec('PRAGMA foreign_keys=OFF')
    const tables = [...referencing()].filter(([table]) => !TOMBSTONE_TABLES.includes(table) && table !== 'contexts')
    for (const [table, key] of tables) {
      const columns = raw.prepare('SELECT name,type FROM pragma_table_info(?)').all(table)
      const projects = raw
        .prepare('SELECT [from] FROM pragma_foreign_key_list(?) WHERE "table"=\'projects\'')
        .all(table)
        .map((row) => row['from'])
      for (const id of [gone.id, kept.id]) {
        const values = columns.map((column) => {
          if (column['name'] === key) return id
          if (projects.includes(column['name'])) return projectId
          return column['type'] === 'INTEGER' ? 999 : `${table}-${String(column['name'])}-${id}`
        })
        raw.prepare(`INSERT INTO ${table} VALUES(${values.map(() => '?').join(',')})`).run(...values)
      }
    }
    const rows = (id: string) =>
      Object.fromEntries(
        tables.map(([table, key]) => [
          table,
          Number(raw.prepare(`SELECT count(*) AS n FROM ${table} WHERE ${key}=?`).get(id)?.['n'])
        ])
      )
    const before = rows(kept.id)
    raw.close()
    const scope = valueOf(await store.deletionScope(projectId, gone.id))
    expect(valueOf(await store.deleteContext(projectId, gone.id, scope))).toBe(true)
    await store.close()
    const check = new DatabaseSync(path)
    try {
      const after = Object.fromEntries(
        tables.map(([table, key]) => [
          table,
          Number(check.prepare(`SELECT count(*) AS n FROM ${table} WHERE ${key}=?`).get(gone.id)?.['n'])
        ])
      )
      expect(Object.values(after).every((count) => count === 0)).toBe(true)
      expect(check.prepare('SELECT 1 FROM contexts WHERE contextId=?').get(gone.id)).toBeUndefined()
      const still = Object.fromEntries(
        tables.map(([table, key]) => [
          table,
          Number(check.prepare(`SELECT count(*) AS n FROM ${table} WHERE ${key}=?`).get(kept.id)?.['n'])
        ])
      )
      expect(still).toEqual(before)
      expect(check.prepare('SELECT contextId,projectId FROM deletions').all()).toEqual([
        { contextId: gone.id, projectId }
      ])
    } finally {
      check.close()
    }
  })

  it('zeigt den Umfang ohne zu schreiben; ein Abbruch ändert nichts', async () => {
    const store = storeAt(path)
    const projectId = await project(store)
    const context = await made(store, projectId, 'Plan')
    valueOf(await store.mark(projectId, context.id, 1, 'Start'))
    valueOf(await store.link(projectId, context.id, { kind: 'branch', ref: 'feature/x' }))
    valueOf(await store.grant(projectId, context.id, { scope: 'session', use: 'target', recipient: agent }))
    valueOf(
      await store.saveDraft(projectId, context.id, {
        id: crypto.randomUUID(),
        base: 1,
        operationId: crypto.randomUUID(),
        changes: []
      })
    )
    const generation = () => {
      const raw = new DatabaseSync(path)
      try {
        return raw.prepare('SELECT generation FROM store').get()?.['generation']
      } finally {
        raw.close()
      }
    }
    const before = generation()
    const scope = valueOf(await store.deletionScope(projectId, context.id))
    expect(scope).toEqual({
      revision: 1,
      revisions: 1,
      milestones: 1,
      suggestions: 0,
      conflicts: 0,
      drafts: 1,
      links: 1,
      grants: 1,
      sessions: 0,
      derivations: 0,
      dependents: 0
    })
    expect(generation()).toBe(before)
    expect(valueOf(await store.read(projectId, context.id))).toMatchObject({ title: 'Plan' })
    await store.close()
  })

  it('verlangt nach einer Änderung seit der Anzeige eine neue Bestätigung', async () => {
    const store = storeAt(path)
    const projectId = await project(store)
    const context = await made(store, projectId, 'Plan')
    const scope = valueOf(await store.deletionScope(projectId, context.id))
    valueOf(
      await store.update(projectId, context.id, {
        operationId: crypto.randomUUID(),
        base: 1,
        changes: [{ kind: 'add', entry: { id: crypto.randomUUID(), section: 'notes', text: 'neu' } }],
        provenance: { origin: 'user' }
      })
    )
    expect(await store.deleteContext(projectId, context.id, scope)).toEqual({ reason: 'stale' })
    expect(valueOf(await store.read(projectId, context.id))).toMatchObject({ revision: 2 })
    await store.close()
  })

  it('löscht auch archivierte Stände; verspätete Vorgänge und Wiederherstellen legen nichts neu an', async () => {
    const store = storeAt(path)
    const projectId = await project(store)
    const operationId = crypto.randomUUID()
    const context = await made(store, projectId, 'Archiv', operationId)
    valueOf(await store.setState(projectId, context.id, 'archive'))
    const scope = valueOf(await store.deletionScope(projectId, context.id))
    valueOf(await store.deleteContext(projectId, context.id, scope))
    const notFound = { reason: 'not-found' }
    expect(await store.deleteContext(projectId, context.id, scope)).toEqual(notFound)
    expect(await store.read(projectId, context.id)).toEqual(notFound)
    expect(valueOf(await store.list(projectId, undefined, true))).toEqual([])
    // Die Wiederholung des Anlegens mit derselben Vorgangs-ID darf den Stand nicht zurückbringen.
    expect(
      await store.create(projectId, { operationId, title: 'Archiv', entries: [entry], provenance: { origin: 'user' } })
    ).toEqual(notFound)
    expect(await store.setState(projectId, context.id, 'restore')).toEqual(notFound)
    expect(
      await store.restore(projectId, context.id, {
        operationId: crypto.randomUUID(),
        base: 1,
        from: 1,
        selection: { sections: ['notes'] },
        provenance: { origin: 'user' }
      })
    ).toEqual(notFound)
    expect(
      await store.update(projectId, context.id, {
        operationId: crypto.randomUUID(),
        base: 1,
        changes: [{ kind: 'edit', id: entry.id, text: 'spät' }],
        provenance: { origin: 'agent' }
      })
    ).toEqual(notFound)
    expect(await store.grant(projectId, context.id, { scope: 'session', use: 'target', recipient: agent })).toEqual(
      notFound
    )
    expect(await store.mark(projectId, context.id, 1, 'Spät')).toEqual(notFound)
    expect(
      await store.attachSession(projectId, context.id, { session: 's1', instance: 'codex', account: 'k', origin: true })
    ).toEqual(notFound)
    expect(await store.linkSource(projectId, 's2', context.id)).toMatchObject({ reason: expect.any(String) })
    expect(
      await store.saveDraft(projectId, context.id, {
        id: crypto.randomUUID(),
        base: 1,
        operationId: crypto.randomUUID(),
        changes: []
      })
    ).toEqual(notFound)
    const late = { kind: 'edit' as const, id: entry.id, text: 'spät' }
    const as = { recipient: agent, at: 2000 }
    expect(
      await store.contribute(projectId, context.id, { operationId: crypto.randomUUID(), base: 1, changes: [late] }, as)
    ).toMatchObject({ reason: expect.any(String) })
    const fact = {
      key: factKey('s1', 'r1', 'test'),
      kind: 'test' as const,
      outcome: 'failed' as const,
      subject: 'npm test',
      source: 'observed' as const,
      session: 's1',
      runId: 'r1',
      at: 5,
      text: 'Tests · fehlgeschlagen'
    }
    expect(await store.recordFact(projectId, fact, { contextId: context.id })).toEqual({
      value: { kind: 'unassigned' }
    })
    expect(await store.settleContext(projectId, context.id, 's1', 'c1', 'sent')).toEqual(notFound)
    expect(valueOf(await store.list(projectId))).toEqual([])
    await store.close()
    expect(remnants(path, context.id)).toEqual({ rows: [], broken: [] })
  })

  it('bereinigt Ableitungen anderer Stände und behält nur einen freigegebenen redigierten Text ohne Prüfsumme', async () => {
    const store = storeAt(path)
    const projectId = await project(store)
    const gone = await made(store, projectId, 'Quelle')
    const other = await made(store, projectId, 'Ziel')
    const origin = JSON.stringify({
      sources: [{ contextId: gone.id, revision: 1, sections: ['notes'], digest: 'abcdef0123456789' }],
      creator: { kind: 'minimap' },
      recipient: { kind: 'user' },
      purpose: 'read',
      at: 1
    })
    const raw = new DatabaseSync(path)
    const insert = raw.prepare('INSERT INTO derivations VALUES(?,?,?,?,?,?,?,?)')
    const summary = crypto.randomUUID()
    const free = crypto.randomUUID()
    const redacted = crypto.randomUUID()
    const text = 'Freigegebener Text'
    insert.run(summary, other.id, 'summary', SECRET, origin, null, null, 1)
    insert.run(free, other.id, 'overview', 'Ohne Bezug', origin.replaceAll(gone.id, other.id), null, null, 1)
    insert.run(
      redacted,
      other.id,
      'redacted',
      text,
      origin,
      summary,
      JSON.stringify({ at: 2, digest: textDigest(text) }),
      2
    )
    raw.close()
    const scope = valueOf(await store.deletionScope(projectId, gone.id))
    expect(scope.dependents).toBe(1)
    valueOf(await store.deleteContext(projectId, gone.id, scope))
    const views = valueOf(await store.derivations(projectId, other.id))
    expect(views.map((view) => view.id).sort()).toEqual([free, redacted].sort())
    const kept = views.find((view) => view.id === redacted)
    expect(kept?.status.state).toBe('released')
    expect(kept?.origin?.sources[0]).toMatchObject({ contextId: gone.id, digest: '0000000000000000' })
    await store.close()
  })

  it('hinterlässt Sessions nur die Kennung mit letzter Verwendung: „Quelle gelöscht“ ohne Namen', async () => {
    const store = storeAt(path)
    const projectId = await project(store)
    const gone = await made(store, projectId, 'Vertraulich')
    const home = await made(store, projectId, 'Zuhause')
    valueOf(
      await store.attachSession(projectId, gone.id, { session: 's1', instance: 'codex', account: 'k', origin: true })
    )
    valueOf(
      await store.attachSession(projectId, home.id, { session: 's2', instance: 'codex', account: 'k', origin: true })
    )
    valueOf(await store.linkSource(projectId, 's2', gone.id))
    const raw = new DatabaseSync(path)
    raw.prepare("INSERT INTO context_uses VALUES('s1','c1',?,1,'sent',NULL,5)").run(gone.id)
    raw
      .prepare("INSERT INTO source_uses VALUES(?,'s2','c2',?,1,'[\"notes\"]','abcdef0123456789','g','pending',6)")
      .run(projectId, gone.id)
    raw.close()
    const scope = valueOf(await store.deletionScope(projectId, gone.id))
    expect(scope.sessions).toBe(2)
    valueOf(await store.deleteContext(projectId, gone.id, scope))
    const links = valueOf(await store.sessionLinks(projectId))
    expect(links.links.map((link) => link.contextId)).toEqual([home.id])
    expect(links.deleted).toEqual([{ session: 's1', contextId: gone.id, kind: 'target', revision: 1, outcome: 'sent' }])
    const view = valueOf(await store.sources(projectId, 's2'))
    expect(view.sources).toEqual([])
    expect(view.candidates.map((candidate) => candidate.id)).not.toContain(gone.id)
    // Eine bei der Löschung noch offene Übermittlung gilt als ungewiss.
    expect(earlierSources('s2', view.sources, view.uses)).toEqual([
      { contextId: gone.id, revision: 1, outcome: 'unclear' }
    ])
    expect(JSON.stringify([links, view])).not.toContain('Vertraulich')
    // Ein neues Ziel macht das gelöschte zum früheren Bezug; am Eingabefeld steht es nicht mehr.
    valueOf(
      await store.attachSession(projectId, home.id, { session: 's1', instance: 'codex', account: 'k', origin: false })
    )
    expect(valueOf(await store.sessionLinks(projectId)).deleted).toMatchObject([{ session: 's1', kind: 'base' }])
    await store.close()
    expect(remnants(path, gone.id)).toEqual({ rows: [], broken: [] })
  })

  it('lässt den Inhalt weder in der Datei noch im WAL zurück', async () => {
    const store = storeAt(path)
    const projectId = await project(store)
    const context = await made(store, projectId, 'Spur')
    // Auch ein früher verworfener Entwurf bleibt nicht in freien Seiten stehen.
    const draftId = crypto.randomUUID()
    const changes = [{ kind: 'edit' as const, id: entry.id, text: `${SECRET} Entwurf` }]
    valueOf(await store.saveDraft(projectId, context.id, { id: draftId, base: 1, operationId: draftId, changes }))
    valueOf(await store.discardDraft(projectId, context.id, draftId))
    const scope = valueOf(await store.deletionScope(projectId, context.id))
    valueOf(await store.deleteContext(projectId, context.id, scope))
    const bytes = async (file: string) => (await readFile(file).catch(() => Buffer.alloc(0))).toString('latin1')
    expect(await bytes(path)).not.toContain(SECRET)
    expect(await bytes(path + '-wal')).not.toContain(SECRET)
    await store.close()
    expect(await bytes(path)).not.toContain(SECRET)
  })

  it('hebt einen Bestand der Fassung davor an und löscht danach einen alten Stand vollständig', async () => {
    const step = SCHEMA_STEPS.findIndex((sqls) => sqls.some((sql) => sql.startsWith('CREATE TABLE deletions')))
    const known = { ...facts, kind: 'git' as const }
    const { projectId, id } = legacyStore(path, SCHEMA_STEPS.slice(0, step), known, [entry])
    const store = storeAt(path)
    const scope = valueOf(await store.deletionScope(projectId, id))
    expect(scope).toMatchObject({ revision: 1, revisions: 1 })
    valueOf(await store.deleteContext(projectId, id, scope))
    await store.close()
    const again = storeAt(path)
    expect(await again.read(projectId, id)).toEqual({ reason: 'not-found' })
    await again.close()
    const check = new DatabaseSync(path, { readOnly: true })
    expect(check.prepare('PRAGMA user_version').get()).toEqual({ user_version: SCHEMA_STEPS.length })
    check.close()
    expect(remnants(path, id)).toEqual({ rows: [], broken: [] })
  })
})
