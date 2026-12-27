/**
 * Der Bestand der Arbeitsstände in seinem Arbeits-Thread (Ticket 49). Jede schreibende
 * Anfrage ist eine Transaktion `BEGIN IMMEDIATE`: Zuordnung, Anlage und Änderung samt
 * Revision und Bestandsgeneration werden zusammen dauerhaft oder gar nicht. Lesen steht in
 * `work-context-rows.ts`, Änderungen und Entwürfe (Ticket 50) in `work-context-writes.ts`.
 */
import { statSync } from 'node:fs'
import type { DatabaseSync, SQLInputValue } from 'node:sqlite'
import { parentPort, workerData } from 'node:worker_threads'
import * as v from 'valibot'
import type { AccessScope } from '../../ports/work-context-access'
import type { WorkContextRequest } from '../../ports/work-context-store'
import { workContextSummarySchema } from '../../../shared/work-contexts/model'
import { failureOf, openStore, SCHEMA_STEPS, type SchemaSteps } from './work-context-schema'
import {
  CorruptRow,
  current,
  damagedSummary,
  draftsOf,
  historyOf,
  read,
  refuse,
  revisionOf,
  rowOf,
  summaryOf
} from './work-context-rows'
import { create, discardDraft, saveDraft, update } from './work-context-writes'
import {
  accessOf,
  check,
  exists,
  grant,
  guardContext,
  revoke,
  setSectionRight,
  visibleContent
} from './work-context-access'
import { addSection, moveSection, setSection, structure } from './work-context-structure'
import { bind, projects, relink } from './work-context-binding'
import { closed, confirmLink, link, links, setState, unlink } from './work-context-lifecycle'
import { compare, mark, milestones, restore } from './work-context-history'
import { assign, assignments, unassign } from './work-context-assignments'
import { accept, contribute, contributions, reject, reopenSuggestion } from './work-context-suggestions'
import {
  attachSession,
  detachSession,
  reserveContext,
  sessionLinks,
  settleContext,
  settleOrphanedUses
} from './work-context-sessions'
import {
  chooseSource,
  linkSource,
  prepareSource,
  revokeSource,
  sourcePreview,
  sources,
  unlinkSource
} from './work-context-sources'
import { reserveSources, settleSources, useSource } from './work-context-source-uses'
import {
  derivationMaterial,
  derivations,
  derivationUse,
  discardDerivation,
  recordDerivation,
  redact,
  releaseDerivation
} from './work-context-derivations'
import { answerClosing, facts, noteRun, recordFact, settleHeld } from './work-context-events'
import {
  bindContinuation,
  continuations,
  dropContinuation,
  reserveContinuation,
  settleContinuation,
  settleOrphanedContinuations
} from './work-context-continuations'
import { beginExchange, exchangeMaterial, settleExchange } from './work-context-exchanges'
import { deleteContext, deletionScope, exportTargets } from './work-context-deletion'
import { reapplyRemovals, recordRemovals, recordsRemovals, removalsPath, type Restored } from './work-context-removals'

const text = v.string()
const idRow = v.object({ id: text })
/** Mit `as` nur Stände, die der Empfänger heute auflisten darf; das Archiv nur für sich (Ticket 57). */
function list(db: DatabaseSync, { projectId, as, archived }: Extract<WorkContextRequest, { op: 'list' }>) {
  const rows = db
    .prepare(current + " AND (c.state='archived')=? ORDER BY c.created,c.rowid")
    .all(projectId, archived ? 1 : 0)
  return rows.flatMap((row) => listed(db, row, as))
}

/**
 * Eine Zeile der Liste. Ist sie beschädigt, bleibt der Rest sichtbar (S-03): Der Nutzer sieht den Stand
 * als beschädigt; ein Agent sieht ihn nicht, denn seine Prüfung lässt sich nicht lesen.
 */
function listed(db: DatabaseSync, row: Record<string, SQLInputValue>, as: AccessScope | undefined) {
  try {
    if (guardContext(db, rowOf(idRow, row)?.id ?? '', as, 'list')) return []
    const summary = summaryOf(row)
    if (v.is(workContextSummarySchema, summary)) return [summary]
  } catch (error) {
    if (!(error instanceof CorruptRow)) throw error
  }
  if (as && as.recipient.kind !== 'user') return []
  return damagedSummary(row) ?? []
}

type ContextRequest = { projectId: string; id: string }
/** Abgeschlossene und archivierte Stände ändern sich erst nach dem Zurückholen (Ticket 57). */
function open<R extends ContextRequest>(work: (db: DatabaseSync, request: R) => unknown) {
  return (db: DatabaseSync, request: R) =>
    (exists(db, request.projectId, request.id) && closed(db, request.id)) || work(db, request)
}

const withEntries = v.object({ entries: v.array(v.unknown()) })
type Read = Extract<WorkContextRequest, { op: 'read' | 'revision' | 'history' }>
/** Erst die Prüfung des Stands, dann der Inhalt, gefiltert nach den heutigen Abschnittsrechten. */
function guarded(db: DatabaseSync, request: Read, purpose: 'read' | 'history', work: () => unknown) {
  if (!exists(db, request.projectId, request.id)) return refuse('not-found')
  const denied = guardContext(db, request.id, request.as, purpose)
  if (denied) return denied
  const result = work()
  return v.is(withEntries, result) ? visibleContent(db, request.id, request.as, result) : result
}

type Ops = Exclude<WorkContextRequest, { op: 'close' | 'store-info' }>
type Handlers = { [K in Ops['op']]: (db: DatabaseSync, request: Extract<Ops, { op: K }>) => unknown }
const handlers: Handlers = {
  bind,
  list,
  create,
  read: (db, request) => guarded(db, request, 'read', () => read(db, request.projectId, request.id)),
  revision: (db, request) =>
    guarded(db, request, 'read', () => revisionOf(db, request.projectId, request.id, request.revision)),
  history: (db, request) => guarded(db, request, 'history', () => historyOf(db, request.projectId, request.id)),
  update,
  drafts: (db, request) =>
    'reason' in read(db, request.projectId, request.id) ? refuse('not-found') : draftsOf(db, request.id),
  'save-draft': open(saveDraft),
  'discard-draft': discardDraft,
  access: accessOf,
  'set-section-right': setSectionRight,
  grant,
  revoke,
  check,
  structure,
  'set-section': open(setSection),
  'move-section': open(moveSection),
  'add-section': open(addSection),
  'set-state': setState,
  links,
  link,
  unlink,
  'confirm-link': confirmLink,
  projects,
  relink,
  milestones,
  mark,
  compare,
  restore,
  assignments,
  assign,
  unassign,
  contribute,
  contributions,
  accept,
  reject,
  'reopen-suggestion': reopenSuggestion,
  'session-links': sessionLinks,
  'attach-session': attachSession,
  'detach-session': detachSession,
  'reserve-context': reserveContext,
  'settle-context': settleContext,
  sources,
  'source-preview': sourcePreview,
  'link-source': linkSource,
  'choose-source': chooseSource,
  'unlink-source': unlinkSource,
  'revoke-source': revokeSource,
  'prepare-source': prepareSource,
  'reserve-sources': reserveSources,
  'use-source': useSource,
  'settle-sources': settleSources,
  derivations,
  'derivation-material': derivationMaterial,
  'record-derivation': recordDerivation,
  redact,
  'release-derivation': releaseDerivation,
  'use-derivation': derivationUse,
  'discard-derivation': discardDerivation,
  'note-run': noteRun,
  'record-fact': recordFact,
  facts,
  'settle-held': settleHeld,
  'answer-closing': answerClosing,
  continuations,
  'bind-continuation': bindContinuation,
  'drop-continuation': dropContinuation,
  'reserve-continuation': reserveContinuation,
  'settle-continuation': settleContinuation,
  'exchange-material': exchangeMaterial,
  'begin-exchange': beginExchange,
  'settle-exchange': settleExchange,
  'deletion-scope': deletionScope,
  'export-targets': exportTargets,
  'delete-context': deleteContext
}
function execute(db: DatabaseSync, request: Ops) {
  return (handlers[request.op] as (db: DatabaseSync, request: Ops) => unknown)(db, request)
}

const refusal = v.object({ reason: v.string() })
/** Gleicht beim Öffnen ab; scheitert das, bleibt der Bestand zu, statt Gelöschtes zu zeigen. */
function reapplied(db: DatabaseSync, removals: string): Restored {
  try {
    return reapplyRemovals(db, removals, Date.now())
  } catch (error) {
    db.close()
    throw error
  }
}

/** Platzbedarf des Bestands auf dem Datenträger, mit Protokoll (S-60); im Arbeitsspeicher keiner. */
function bytesOf(path: string): number {
  if (path === ':memory:') return 0
  const size = (file: string) => statSync(file, { throwIfNoEntry: false })?.size ?? 0
  return size(path) + size(`${path}-wal`)
}

/** Nur beim App-Start stammen offene Vormerkungen aus einem früheren Lauf (Tickets 58, 63, 70). */
function recoverReservations(connection: DatabaseSync, mode: 'startup' | 'client') {
  if (mode === 'client') return
  settleOrphanedUses(connection)
  settleOrphanedContinuations(connection)
}

/** Eine Verbindung je Arbeits-Thread; nach gescheitertem Öffnen versucht die nächste Anfrage es erneut. */
export function workContextDatabase(
  path: string,
  steps: SchemaSteps = SCHEMA_STEPS,
  mode: 'startup' | 'client' = 'startup'
) {
  let connection: DatabaseSync | undefined
  const removals = removalsPath(path)
  /** Was das letzte Öffnen nach einer Rücksicherung erneut löschte und widerrief (S-61). */
  let restored: Restored = { contexts: 0, grants: 0 }
  return (request: WorkContextRequest): unknown => {
    if (request.op === 'close') {
      connection?.close()
      connection = undefined
      return true
    }
    try {
      if (!connection) {
        const opened = openStore(path, steps)
        if ('reason' in opened) return opened
        // Gelöschte Zeilen überschreibt SQLite mit Nullen, auch verworfene Entwürfe (Ticket 72).
        opened.db.exec('PRAGMA secure_delete=ON')
        // Nach einer Rücksicherung kehrt nichts Gelöschtes und nichts Widerrufenes zurück (P1-6, S-61).
        if (removals) restored = reapplied(opened.db, removals)
        connection = opened.db
        recoverReservations(connection, mode)
      }
      if (request.op === 'store-info') return { bytes: bytesOf(path), restored }
      const result = execute(connection, request)
      if (removals && recordsRemovals(request.op) && !v.is(refusal, result)) recordRemovals(connection, removals)
      return result
    } catch (error) {
      return refuse(error instanceof CorruptRow ? 'corrupt' : failureOf(error))
    }
  }
}

const start = v.safeParse(v.object({ workContextDatabase: v.string() }), workerData)
if (parentPort && start.success) {
  const port = parentPort
  const handle = workContextDatabase(start.output.workContextDatabase)
  port.on('message', (request: WorkContextRequest) => {
    port.postMessage(handle(request))
    if (request.op === 'close') port.close()
  })
}
