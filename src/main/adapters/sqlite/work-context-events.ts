/**
 * Technische Ereignisse im Bestand der Arbeitsstände (M15, Ticket 62). Jede Erfassung ist eine
 * Transaktion: Schlüssel prüfen, zuordnen, nach `routeFact` behandeln und festhalten. Was in den
 * Inhalt kommt, geht über den gewöhnlichen Änderungsweg (`updateWithin`) mit Herkunft `system`; Rechte
 * und Lebenszyklus prüft er dort noch einmal. Die Zuordnung eines Laufs steht mit seinem Beginn fest
 * (`run_targets`): Ein späterer Wechsel des Schreibziels lenkt verspätete Meldungen nicht um.
 */
import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import * as v from 'valibot'
import type { EventRequest } from '../../ports/work-context-events'
import type { WorkContextRequest } from '../../ports/work-context-store'
import { sectionRightSchema } from '../../../shared/work-contexts/access'
import {
  closingDecisionSchema,
  factSchema,
  routeFact,
  sectionOfFact,
  type FactInput,
  type FactState
} from '../../../shared/work-contexts/events'
import { nextLifecycle } from '../../../shared/work-contexts/lifecycle'
import { transaction } from './work-context-schema'
import { nextGeneration, present, read, refuse, rowOf } from './work-context-rows'
import { exists } from './work-context-access'
import { stateOf } from './work-context-lifecycle'
import { updateWithin } from './work-context-writes'

type Op<K> = Extract<EventRequest, { op: K }>
type Update = Extract<WorkContextRequest, { op: 'update' }>

const contextRow = v.object({ contextId: v.nullable(v.string()) })

/** Das heutige Schreibziel der Session in diesem Projekt; `null` ohne Ziel. */
function targetOf(db: DatabaseSync, projectId: string, session: string): string | null {
  const row = db
    .prepare(
      "SELECT l.contextId FROM session_links l JOIN contexts c ON c.contextId=l.contextId WHERE l.session=? AND l.role='target' AND c.projectId=?"
    )
    .get(session, projectId)
  return rowOf(contextRow, row)?.contextId ?? null
}

/** Das festgehaltene Ziel des Laufs; beim ersten Fakt eines Laufs das heutige Schreibziel. */
function pinned(db: DatabaseSync, projectId: string, session: string, runId: string, at: number): string | null {
  const row = db.prepare('SELECT contextId FROM run_targets WHERE session=? AND runId=?').get(session, runId)
  if (row) return rowOf(contextRow, row)?.contextId ?? null
  const target = targetOf(db, projectId, session)
  db.prepare('INSERT INTO run_targets VALUES(?,?,?,?)').run(session, runId, target, at)
  return target
}

export function noteRun(db: DatabaseSync, { projectId, session, runId, at }: Op<'note-run'>) {
  return transaction(db, () => {
    nextGeneration(db)
    pinned(db, projectId, session, runId, at)
    return true
  })
}

/** Wohin der Fakt gehört: der genannte Stand, das Ziel seines Laufs oder das der Session. */
function placeOf(db: DatabaseSync, { projectId, fact, place, at }: Op<'record-fact'>): string | null {
  if (place.contextId) return exists(db, projectId, place.contextId) ? place.contextId : null
  if (!fact.session) return null
  return fact.runId ? pinned(db, projectId, fact.session, fact.runId, at) : targetOf(db, projectId, fact.session)
}

const flags = v.object({ confirm: v.number() })
function rightOf(db: DatabaseSync, id: string, section: string) {
  const row = db.prepare('SELECT section,role,confirm,export FROM section_rights WHERE contextId=? AND section=?')
  const found = row.get(id, section)
  if (!found) return undefined
  const bits = rowOf(flags, found)
  return rowOf(sectionRightSchema, { ...found, confirm: bits?.confirm === 1, export: false })
}

const revisionRow = v.object({ revision: v.number() })
const withEntries = v.object({ entries: v.array(v.object({ section: v.string(), text: v.string() })) })

/**
 * Bringt den Fakt als neue Zeile in seinen Abschnitt; die Revision oder `undefined`, wenn der
 * Änderungsweg ablehnt oder die gleiche Zeile schon dasteht (dann bleibt er ein Fakt). So wächst der
 * Abschnitt nicht mit jedem Lauf, der dieselbe Datei ändert oder denselben Test gleich beendet.
 */
function apply(db: DatabaseSync, projectId: string, id: string, fact: FactInput, at: number): number | undefined {
  const section = sectionOfFact(fact.kind)
  const now = rowOf(revisionRow, db.prepare('SELECT revision FROM contexts WHERE contextId=?').get(id))
  if (!section || !now) return undefined
  const stored = read(db, projectId, id)
  const content = 'reason' in stored ? undefined : rowOf(withEntries, stored)
  if (content?.entries.some((entry) => entry.section === section && entry.text === fact.text)) return undefined
  const update: Update = {
    op: 'update',
    projectId,
    id,
    operationId: randomUUID(),
    base: now.revision,
    changes: [{ kind: 'add', entry: { id: randomUUID(), section, text: fact.text } }],
    provenance: { origin: 'system', ...(fact.session && { sourceSession: fact.session }) },
    at
  }
  const reply = updateWithin(db, update)
  return 'reason' in reply ? undefined : (rowOf(revisionRow, reply)?.revision ?? undefined)
}

/** Die eine Regel, angewandt im Bestand: Zustand und Rechte von heute. */
function handle(db: DatabaseSync, projectId: string, id: string, fact: FactInput, at: number) {
  const section = sectionOfFact(fact.kind)
  const route = routeFact(fact.kind, stateOf(db, id), section ? rightOf(db, id, section) : undefined)
  if (route === 'hold') return { state: 'held' as const }
  const revision = route === 'apply' ? apply(db, projectId, id, fact, at) : undefined
  return revision ? { state: 'applied' as const, revision } : { state: 'recorded' as const }
}

export function recordFact(db: DatabaseSync, request: Op<'record-fact'>) {
  return transaction(db, () => {
    const { fact, place, projectId, at } = request
    if (db.prepare('SELECT 1 FROM context_facts WHERE factKey=?').get(fact.key)) return { kind: 'repeat' }
    const id = placeOf(db, request)
    if (!id) {
      nextGeneration(db)
      return { kind: 'unassigned' }
    }
    const { state, revision } = handle(db, projectId, id, fact, at)
    if (!revision) nextGeneration(db)
    db.prepare('INSERT INTO context_facts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
      fact.key,
      id,
      fact.kind,
      fact.outcome ?? null,
      fact.subject,
      fact.source,
      fact.session ?? null,
      fact.runId ?? null,
      place.checkoutId ?? null,
      fact.at,
      fact.text,
      state,
      revision ?? null,
      at
    )
    return { kind: 'recorded', contextId: id, state, ...(revision && { revision }) }
  })
}

const FACT_COLUMNS =
  'SELECT factKey AS key,contextId,kind,outcome,subject,source,session,runId,checkoutId AS checkout,at,text,state,revision,recorded FROM context_facts'
/** Höchstens so viele der jüngsten Fakten je Stand; vorgemerkte zählen immer mit. */
const FACT_LIMIT = 500

function factsOf(db: DatabaseSync, id: string, where = '') {
  return db
    .prepare(`${FACT_COLUMNS} WHERE contextId=?${where} ORDER BY recorded,rowid`)
    .all(id)
    .map((row) => rowOf(factSchema, present(row)))
    .filter((fact) => !!fact)
}

export function facts(db: DatabaseSync, { projectId, id }: Op<'facts'>) {
  if (!exists(db, projectId, id)) return refuse('not-found')
  const all = factsOf(db, id)
  const recent = all.slice(-FACT_LIMIT)
  const held = all.slice(0, -FACT_LIMIT).filter((fact) => fact.state === 'held')
  const decisions = db
    .prepare('SELECT cause,decision,at FROM closing_answers WHERE contextId=? ORDER BY at,rowid')
    .all(id)
    .map((row) => rowOf(closingDecisionSchema, row))
    .filter((answer) => !!answer)
  return { facts: [...held, ...recent], decisions }
}

/** Wechselt den Zustand mit `action`; `false`, wenn er nicht gilt. */
function transition(db: DatabaseSync, id: string, action: 'resume' | 'complete'): boolean {
  const next = nextLifecycle({ state: stateOf(db, id) }, action)
  if (!next) return false
  db.prepare('UPDATE contexts SET state=?,previous=NULL WHERE contextId=?').run(next.state, id)
  return true
}

export function settleHeld(db: DatabaseSync, { projectId, id, decision, at }: Op<'settle-held'>) {
  return transaction(db, () => {
    if (!exists(db, projectId, id)) return refuse('not-found')
    // Schon fortgesetzt: Die Wahl gilt weiter für das, was noch vorgemerkt ist. Archiviert erst nach Wiederherstellen.
    const state = stateOf(db, id)
    if (state === 'archived') return refuse('invalid')
    // Verwerfen lässt einen abgeschlossenen Stand abgeschlossen; nur Übernehmen nimmt ihn wieder auf.
    const resume = state === 'paused' || (state === 'completed' && decision === 'take')
    if (resume && !transition(db, id, 'resume')) return refuse('invalid')
    nextGeneration(db)
    const mark = db.prepare('UPDATE context_facts SET state=?,revision=? WHERE factKey=?')
    for (const fact of factsOf(db, id, " AND state='held'")) {
      // Übernehmen geht durch dieselbe Regel wie jede Erfassung, nun mit dem fortgesetzten Zustand.
      const outcome: { state: FactState; revision?: number } =
        decision === 'take' ? handle(db, projectId, id, fact, at) : { state: 'discarded' }
      mark.run(outcome.state, outcome.revision ?? null, fact.key)
    }
    return read(db, projectId, id)
  })
}

const CLOSING_KINDS = "('merge','feature-done')"
export function answerClosing(db: DatabaseSync, { projectId, id, cause, decision, at }: Op<'answer-closing'>) {
  return transaction(db, () => {
    if (!exists(db, projectId, id)) return refuse('not-found')
    const known = db
      .prepare(`SELECT 1 FROM context_facts WHERE factKey=? AND contextId=? AND kind IN ${CLOSING_KINDS}`)
      .get(cause, id)
    if (!known) return refuse('not-found')
    // Nur „Abschließen“ ändert den Zustand; „Später“ und „Weiterarbeiten“ merken sich nur den Anlass.
    if (decision === 'complete' && !transition(db, id, 'complete')) return refuse('invalid')
    nextGeneration(db)
    db.prepare('INSERT OR REPLACE INTO closing_answers VALUES(?,?,?,?)').run(id, cause, decision, at)
    return read(db, projectId, id)
  })
}
