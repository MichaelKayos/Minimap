/**
 * Verwendungen von Wissensquellen (Ticket 63; D22, D54). Beim Versand prüft eine Transaktion jede
 * bestätigte Auswahl der Session neu: Freigabe, Identität, heutige Rechte und Prüfsumme. Erst dann
 * merkt sie die Fassung für genau diesen Auftrag vor; die Antwort des Anbieters macht daraus eine
 * Verwendung, eine ungewisse oder, bei klarer Ablehnung, wieder eine bestätigte Auswahl. Was die
 * Prüfung nicht besteht, verfällt: Alter Inhalt bleibt nach einem Widerruf gesperrt.
 */
import type { DatabaseSync } from 'node:sqlite'
import * as v from 'valibot'
import type { ReservedSource, SourceRequest } from '../../ports/work-context-sources'
import { allowed, checkAccess, type AgentRecipient, type Denied } from '../../../shared/work-contexts/access'
import { preparedSchema, selected, sourceDigest, type Prepared } from '../../../shared/work-contexts/sources'
import { transaction } from './work-context-schema'
import { nextGeneration, refuse, rowOf } from './work-context-rows'
import { accessOf } from './work-context-access'
import { contextOf, preparedOf, projectPath, sectionsAt } from './work-context-sources'

type Op<K> = Extract<SourceRequest, { op: K }>

const text = v.string()
const pendingRow = v.object({ contextId: text, prepared: text })

type Checked = { item: ReservedSource; prepared: Prepared } | Denied | typeof stale
const stale = { reason: 'stale' } as const

/** Eine bestätigte Auswahl, wie sie dieser Agent heute lesen darf; sonst warum nicht. */
function check(
  db: DatabaseSync,
  request: { recipient: AgentRecipient; at: number },
  contextId: string,
  prepared: Prepared
): Checked {
  const context = contextOf(db, contextId)
  const rights = context && accessOf(db, { op: 'access', projectId: context.projectId, id: contextId })
  if (!context || !rights || 'reason' in rights) return stale
  const grant = rights.grants.find((item) => item.id === prepared.grant)
  if (!grant || grant.revoked !== undefined) return { reason: 'denied', cause: 'revoked' }
  const as = { recipient: request.recipient, at: request.at }
  const decision = checkAccess({ ...as, purpose: 'read', state: rights })
  if (!allowed(decision)) return decision
  const sections = sectionsAt(db, context.projectId, contextId, prepared.revision, as)
  const chosen = sections && selected(sections, prepared.sections)
  if (!chosen || sourceDigest(prepared.revision, chosen) !== prepared.digest) return stale
  const project = projectPath(db, context.projectId)
  const { projectId, title } = context
  return { item: { contextId, projectId, title, project, revision: prepared.revision, sections: chosen }, prepared }
}

/**
 * Alle bestätigten Auswahlen der Session für diesen Auftrag. Besteht eine die Prüfung nicht, geht
 * keine hinaus; die durchgefallene verfällt und der Grund kommt zurück. Derselbe Auftrag noch einmal
 * ergibt `repeat`: Nichts wird neu vorgemerkt.
 */
export function reserveSources(db: DatabaseSync, request: Op<'reserve-sources'>) {
  const { projectId, recipient, commandId, at } = request
  return transaction(db, () => {
    if (db.prepare('SELECT 1 FROM source_uses WHERE session=? AND commandId=?').get(recipient.session, commandId))
      return { kind: 'repeat' }
    const rows = db
      .prepare(
        'SELECT contextId,prepared FROM session_sources WHERE owner=? AND session=? AND prepared IS NOT NULL ORDER BY created,rowid'
      )
      .all(projectId, recipient.session)
      .flatMap((row) => rowOf(pendingRow, row) ?? [])
    if (!rows.length) return { kind: 'none' }
    nextGeneration(db)
    const checked = rows.map((row) => {
      const prepared = preparedOf(row.prepared)
      return { contextId: row.contextId, result: prepared ? check(db, request, row.contextId, prepared) : stale }
    })
    const failed = checked.filter(({ result }) => !('item' in result))
    const clear = db.prepare('UPDATE session_sources SET prepared=NULL,updated=? WHERE session=? AND contextId=?')
    if (failed.length) {
      for (const { contextId } of failed) clear.run(at, recipient.session, contextId)
      return failed[0]!.result
    }
    const insert = db.prepare("INSERT INTO source_uses VALUES(?,?,?,?,?,?,?,?,'pending',?)")
    const items = checked.flatMap(({ contextId, result }) => {
      if (!('item' in result)) return []
      const { prepared, item } = result
      insert.run(
        projectId,
        recipient.session,
        commandId,
        contextId,
        prepared.revision,
        JSON.stringify(prepared.sections),
        prepared.digest,
        prepared.grant,
        at
      )
      clear.run(at, recipient.session, contextId)
      return [item]
    })
    return { kind: 'reserved', items }
  })
}

/** Gespeichertes JSON; was keins ist, ergibt nichts und fällt an der Prüfung danach durch. */
function jsonOf(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

const useRow = v.object({
  contextId: text,
  revision: v.number(),
  sections: text,
  digest: text,
  grantId: text
})

/**
 * Eine Verwendung als bestätigte Auswahl; gespeicherte Abschnitte mit Schema gelesen. Was nicht zum
 * Schema passt, kommt nicht zurück; die Auswahl gilt dann als nicht vorgemerkt.
 */
function usedAsPrepared(row: v.InferOutput<typeof useRow>): Prepared | undefined {
  const { revision, digest, grantId: grant } = row
  const read = v.safeParse(preparedSchema, { revision, sections: jsonOf(row.sections), digest, grant })
  return read.success ? read.output : undefined
}

/**
 * Nach der Antwort des Anbieters. Angenommen oder ungewiss: Die Fassung gilt als verwendet bzw.
 * ungewiss, ohne Wiederholung. Klar abgelehnt: nie gesendet; die Auswahl ist wieder bestätigt, solange
 * Quelle und Freigabe bestehen und keine neue bestätigt wurde.
 */
export function settleSources(db: DatabaseSync, { projectId, session, commandId, outcome }: Op<'settle-sources'>) {
  return transaction(db, () => {
    const select =
      "SELECT contextId,revision,sections,digest,grantId FROM source_uses WHERE owner=? AND session=? AND commandId=? AND outcome='pending'"
    const rows = db
      .prepare(select)
      .all(projectId, session, commandId)
      .flatMap((row) => rowOf(useRow, row) ?? [])
    if (!rows.length) return true
    nextGeneration(db)
    if (outcome !== 'refused') {
      db.prepare(
        "UPDATE source_uses SET outcome=? WHERE owner=? AND session=? AND commandId=? AND outcome='pending'"
      ).run(outcome, projectId, session, commandId)
      return true
    }
    const restore = db.prepare(
      'UPDATE session_sources SET prepared=? WHERE owner=? AND session=? AND contextId=? AND prepared IS NULL ' +
        'AND EXISTS(SELECT 1 FROM grants g WHERE g.grantId=? AND g.revoked IS NULL)'
    )
    for (const row of rows) {
      const prepared = usedAsPrepared(row)
      if (prepared) restore.run(JSON.stringify(prepared), projectId, session, row.contextId, row.grantId)
    }
    db.prepare("DELETE FROM source_uses WHERE owner=? AND session=? AND commandId=? AND outcome='pending'").run(
      projectId,
      session,
      commandId
    )
    return true
  })
}

/**
 * Nachladen über das Werkzeug (66; S-33, S-80): Maßgeblich ist die bestätigte Auswahl, sonst die
 * zuletzt verwendete Fassung, nie die heutige. Geprüft wird wie beim Versand; was die Prüfung
 * besteht, ist mit diesem Aufruf verwendet. Eine bestätigte Auswahl ist damit verbraucht und geht mit
 * dem nächsten Auftrag nicht noch einmal hinaus. Ohne Bestätigung gibt es nichts zu laden.
 */
export function useSource(db: DatabaseSync, request: Op<'use-source'>) {
  const { contextId, recipient, revision, at } = request
  return transaction(db, () => {
    const source = confirmedSource(db, request)
    // Ohne Verknüpfung ist der Stand keine Quelle (mehr), auch nicht als früher verwendete.
    if (!source) return refuse('not-found')
    const { fresh, confirmed } = source
    if (!confirmed) return nothingConfirmed(db, contextId, recipient, at)
    if (revision !== undefined && revision !== confirmed.revision) return refuse('invalid')
    const checked = check(db, { recipient, at }, contextId, confirmed)
    // Die zuletzt verwendete Fassung ist schon belegt: nur lesen, nichts neu verbuchen.
    if (!fresh) return 'item' in checked ? checked.item : checked
    nextGeneration(db)
    if ('item' in checked) recordUse(db, request, confirmed)
    db.prepare('UPDATE session_sources SET prepared=NULL,updated=? WHERE session=? AND contextId=?').run(
      at,
      recipient.session,
      contextId
    )
    return 'item' in checked ? checked.item : checked
  })
}

/** Die bestätigte Auswahl der Session, sonst die zuletzt verwendete Fassung; ohne Verknüpfung nichts. */
function confirmedSource(db: DatabaseSync, { projectId, contextId, recipient }: Op<'use-source'>) {
  const { session } = recipient
  const link = rowOf(
    v.object({ prepared: v.nullable(text) }),
    db
      .prepare('SELECT prepared FROM session_sources WHERE owner=? AND session=? AND contextId=?')
      .get(projectId, session, contextId)
  )
  if (!link) return undefined
  const last = rowOf(
    useRow,
    db
      .prepare(
        "SELECT contextId,revision,sections,digest,grantId FROM source_uses WHERE owner=? AND session=? AND contextId=? AND outcome IN ('sent','unclear') ORDER BY at DESC,rowid DESC LIMIT 1"
      )
      .get(projectId, session, contextId)
  )
  const fresh = preparedOf(link.prepared)
  return { fresh, confirmed: fresh ?? (last && usedAsPrepared(last)) }
}

/** Ohne bestätigte Fassung gibt es nichts zu laden: abgelehnt nach heutigem Recht, sonst veraltet. */
function nothingConfirmed(db: DatabaseSync, contextId: string, recipient: AgentRecipient, at: number) {
  const context = contextOf(db, contextId)
  const rights = context && accessOf(db, { op: 'access', projectId: context.projectId, id: contextId })
  if (!rights || 'reason' in rights) return refuse('not-found')
  const decision = checkAccess({ recipient, at, purpose: 'read', state: rights })
  return allowed(decision) ? stale : decision
}

/** Verbucht die bestätigte Fassung als mit diesem Aufruf verwendet. */
function recordUse(db: DatabaseSync, request: Op<'use-source'>, confirmed: Prepared) {
  const { projectId, contextId, recipient, commandId, at } = request
  db.prepare("INSERT OR IGNORE INTO source_uses VALUES(?,?,?,?,?,?,?,?,'sent',?)").run(
    projectId,
    recipient.session,
    commandId,
    contextId,
    confirmed.revision,
    JSON.stringify(confirmed.sections),
    confirmed.digest,
    confirmed.grant,
    at
  )
}
