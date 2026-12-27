/**
 * Ableitungen im Bestand der Arbeitsstände (Ticket 64). Eine Ableitung gehört einem Stand und liegt
 * außerhalb seiner Revisionen und Einträge, damit nie die Rechte des Stands, sondern die ihrer Quellen
 * gelten. Private Abschnitte gehen in keine Ableitung ein (`sectionsAt`, wie bei Wissensquellen);
 * die übrigen filtert `derivationInputs` je Empfänger und Zweck. Zustand und Sperre entstehen bei jedem
 * Lesen aus den heutigen Rechten, nie aus einer gespeicherten Markierung. Eine unlesbare Herkunft
 * bleibt gespeichert und gilt als unklar. Tatsachen und Schreibrecht: `work-context-derivation-facts.ts`.
 */
import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import * as v from 'valibot'
import type { AccessScope } from '../../ports/work-context-access'
import type { DerivationRequest } from '../../ports/work-context-derivations'
import { textDigest } from '../../../shared/work-contexts/base-context'
import {
  derivationInputs,
  derivationSchema,
  derivationStatus,
  originSchema,
  sectionsDigest,
  useDerivation,
  type Derivation,
  type DerivationFacts,
  type DerivationOrigin,
  type DerivationView
} from '../../../shared/work-contexts/derivations'
import { selected } from '../../../shared/work-contexts/sources'
import { transaction } from './work-context-schema'
import { nextGeneration, refuse, rowOf } from './work-context-rows'
import { accessOf, exists, guardContext } from './work-context-access'
import { contextOf, sectionsAt } from './work-context-sources'
import { factsOf, usedSources, writeDenied } from './work-context-derivation-facts'

type Op<K> = Extract<DerivationRequest, { op: K }>

const text = v.string()
const row = v.object({
  derivationId: text,
  contextId: text,
  kind: text,
  text,
  origin: v.nullable(text),
  parent: v.nullable(text),
  released: v.nullable(text),
  created: v.number()
})

/** JSON aus einer Spalte nach Schema; unlesbar ergibt `undefined`. */
function parsed<T>(schema: v.GenericSchema<unknown, T>, value: string | null): T | undefined {
  if (value === null) return undefined
  try {
    return rowOf(schema, JSON.parse(value))
  } catch {
    return undefined
  }
}

const releaseSchema = derivationSchema.entries.release.wrapped

export function derivationOf(value: unknown): Derivation | undefined {
  const stored = rowOf(row, value)
  if (!stored) return undefined
  const origin = parsed(originSchema, stored.origin)
  const release = parsed(releaseSchema, stored.released)
  return rowOf(derivationSchema, {
    id: stored.derivationId,
    contextId: stored.contextId,
    kind: stored.kind,
    text: stored.text,
    ...(origin && { origin }),
    ...(stored.parent !== null && { parent: stored.parent }),
    ...(release && { release }),
    created: stored.created
  })
}

export const SELECT = 'SELECT derivationId,contextId,kind,text,origin,parent,released,created FROM derivations'
const derivationsOf = (db: DatabaseSync, id: string) =>
  db
    .prepare(`${SELECT} WHERE contextId=? ORDER BY created,rowid`)
    .all(id)
    .flatMap((item) => derivationOf(item) ?? [])
export const oneOf = (db: DatabaseSync, id: string, derivationId: string) =>
  derivationOf(db.prepare(`${SELECT} WHERE contextId=? AND derivationId=?`).get(id, derivationId))

const viewOf = (doc: Derivation, facts: DerivationFacts): DerivationView => ({
  ...doc,
  digest: textDigest(doc.text),
  status: derivationStatus(doc, facts)
})

/** Für den Nutzer alle mit Zustand; für jeden anderen nur, was die Prüfung ihm heute zum Lesen gibt. */
export function derivations(db: DatabaseSync, { projectId, id, at, as }: Op<'derivations'>) {
  if (!exists(db, projectId, id)) return refuse('not-found')
  const denied = guardContext(db, id, as, 'read')
  if (denied) return denied
  const facts = factsOf(db, projectId, id, as?.at ?? at)
  const docs = derivationsOf(db, id)
  const readable =
    !as || as.recipient.kind === 'user'
      ? docs
      : docs.filter((doc) => useDerivation(doc, facts, { recipient: as.recipient, purpose: 'read' }).kind === 'usable')
  return readable.map((doc) => viewOf(doc, facts))
}

/** Die heute lesbaren Abschnitte einer Fassung, gefiltert für Empfänger und Zweck. */
function admittedAt(
  db: DatabaseSync,
  projectId: string,
  id: string,
  revision: number,
  as: AccessScope,
  purpose: Op<'derivation-material'>['purpose']
) {
  const sections = sectionsAt(db, projectId, id, revision)
  const access = accessOf(db, { op: 'access', projectId, id })
  if (!sections || 'reason' in access) return undefined
  return derivationInputs(sections, access, { recipient: as.recipient, purpose, at: as.at }).admitted
}

export function derivationMaterial(db: DatabaseSync, { projectId, id, purpose, as }: Op<'derivation-material'>) {
  const context = exists(db, projectId, id) && contextOf(db, id)
  if (!context) return refuse('not-found')
  const denied = guardContext(db, id, as, purpose)
  if (denied) return denied
  const sections = admittedAt(db, projectId, id, context.revision, as, purpose)
  if (!sections?.length) return refuse('invalid')
  const keys = sections.map((section) => section.section)
  return {
    title: context.title,
    revision: context.revision,
    sections,
    basis: { contextId: id, revision: context.revision, sections: keys, digest: sectionsDigest(sections) }
  }
}

/** Wer die Ableitung erstellte: Minimap für den Überblick, sonst der Empfänger selbst. */
function creatorOf(kind: Op<'record-derivation'>['kind'], as: AccessScope): DerivationOrigin['creator'] | undefined {
  if (kind === 'overview') return { kind: 'minimap' }
  const who = as.recipient
  if (who.kind === 'agent') return { kind: 'agent', session: who.session, agent: who.agent, account: who.account }
  return who.kind === 'user' ? { kind: 'user' } : undefined
}

const insert = 'INSERT INTO derivations VALUES(?,?,?,?,?,?,?,?)'

/** Prüft die Grundlage erneut: dieselbe Fassung, nur heute zulässige Abschnitte, dieselbe Prüfsumme. */
export function recordDerivation(db: DatabaseSync, request: Op<'record-derivation'>) {
  const { projectId, id, kind, basis, purpose, replace, as } = request
  return transaction(db, () => {
    if (!exists(db, projectId, id)) return refuse('not-found')
    const denied = guardContext(db, id, as, purpose) ?? writeDenied(db, id, as)
    if (denied) return denied
    const creator = creatorOf(kind, as)
    if (!creator || basis.contextId !== id) return refuse('invalid')
    if (replace !== undefined && (as.recipient.kind !== 'user' || !oneOf(db, id, replace))) return refuse('invalid')
    const admitted = admittedAt(db, projectId, id, basis.revision, as, purpose) ?? []
    const chosen = selected(admitted, basis.sections)
    if (chosen.length !== new Set(basis.sections).size || sectionsDigest(chosen) !== basis.digest)
      return refuse('stale')
    nextGeneration(db)
    if (replace !== undefined) db.prepare('DELETE FROM derivations WHERE derivationId=?').run(replace)
    // Ein Agent kann aus den Wissensquellen seiner Session geschöpft haben: Sie gehören zur Herkunft.
    const used = creator.kind === 'agent' ? usedSources(db, projectId, creator.session, id) : []
    const origin: DerivationOrigin = {
      sources: [basis, ...used],
      creator,
      recipient: as.recipient,
      purpose,
      at: as.at
    }
    const derivationId = randomUUID()
    db.prepare(insert).run(derivationId, id, kind, request.text, JSON.stringify(origin), null, null, as.at)
    const stored = oneOf(db, id, derivationId)
    return stored ? viewOf(stored, factsOf(db, projectId, id, as.at)) : refuse('corrupt')
  })
}

/** Ein redigierter Text mit der Herkunft seiner Vorlage, ohne Freigabe. */
export function redact(db: DatabaseSync, { projectId, id, derivationId, text: value, at }: Op<'redact'>) {
  return transaction(db, () => {
    const parent = exists(db, projectId, id) && oneOf(db, id, derivationId)
    if (!parent) return refuse('not-found')
    const denied = writeDenied(db, id)
    if (denied) return denied
    nextGeneration(db)
    const redactedId = randomUUID()
    const origin = parent.origin ? JSON.stringify(parent.origin) : null
    db.prepare(insert).run(redactedId, id, 'redacted', value, origin, parent.id, null, at)
    const stored = oneOf(db, id, redactedId)
    return stored ? viewOf(stored, factsOf(db, projectId, id, at)) : refuse('corrupt')
  })
}

/** Gibt genau den geprüften Text frei; Rechte und Freigaben der Quellen bleiben unberührt. */
export function releaseDerivation(db: DatabaseSync, request: Op<'release-derivation'>) {
  const { projectId, id, derivationId, digest, at, confirmOrigin } = request
  return transaction(db, () => {
    const doc = exists(db, projectId, id) && oneOf(db, id, derivationId)
    if (!doc) return refuse('not-found')
    if (doc.kind !== 'redacted') return refuse('invalid')
    if (textDigest(doc.text) !== digest) return refuse('stale')
    const denied = writeDenied(db, id)
    if (denied) return denied
    nextGeneration(db)
    const release = { at, digest, ...(confirmOrigin && { origin: 'confirmed' as const }) }
    db.prepare('UPDATE derivations SET released=? WHERE derivationId=?').run(JSON.stringify(release), doc.id)
    const stored = oneOf(db, id, derivationId)
    return stored ? viewOf(stored, factsOf(db, projectId, id, at)) : refuse('corrupt')
  })
}

export function derivationUse(db: DatabaseSync, { projectId, id, derivationId, purpose, as }: Op<'use-derivation'>) {
  const doc = exists(db, projectId, id) && oneOf(db, id, derivationId)
  if (!doc) return refuse('not-found')
  return useDerivation(doc, factsOf(db, projectId, id, as.at), { recipient: as.recipient, purpose })
}

export function discardDerivation(db: DatabaseSync, { projectId, id, derivationId }: Op<'discard-derivation'>) {
  return transaction(db, () => {
    if (!exists(db, projectId, id)) return refuse('not-found')
    if (!oneOf(db, id, derivationId)) return true
    const denied = writeDenied(db, id)
    if (denied) return denied
    nextGeneration(db)
    db.prepare('DELETE FROM derivations WHERE contextId=? AND derivationId=?').run(id, derivationId)
    return true
  })
}
