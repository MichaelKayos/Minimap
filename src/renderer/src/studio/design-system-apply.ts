/**
 * Was die Oberfläche zu „Übernehmen“ zeigt und anbietet (design-systems/09,
 * D17, D18, D27, D30, N5): was die Vorschau je Prototyp täte, wo ein
 * „Übernehmen“-Auftrag gerade steht, welche Wörter und Knöpfe die Leiste am
 * Prototyp zeigt, was „Auf alle übernehmen (n)“ zählt und die Ergebniszeile.
 * Reine Regeln, ohne Vue.
 */
import type { Session } from '../../../shared/session'
import type { HandoffRecord, HandoffState } from '../../../shared/studio/handoff'
import { previewAction } from './handoffs'

/**
 * Was „Übernehmen“ für einen Prototyp täte (D27): `send` bei *frei*,
 * `enqueue` bei *läuft* und *braucht dich* („Wartet“), `resume` bei einer
 * beendeten oder nicht in der App hängenden Session (`nextAccess`), `skip` ohne Session.
 */
type ApplyPlan = 'send' | 'enqueue' | 'resume' | 'skip'

export function applyPlan(session: Pick<Session, 'status' | 'location'> | undefined): ApplyPlan {
  return session ? previewAction(session) : 'skip'
}

/** Wo der „Übernehmen“-Auftrag für den aktuellen Hash steht. */
interface ApplyDelivery {
  id: string
  state: Exclude<HandoffState, 'discarded'>
}

/**
 * Der jüngste „Übernehmen“-Auftrag an `prototype` für genau `guidanceHash`
 * (die Liste ist nach Zeit absteigend). Ein Auftrag für einen älteren Hash
 * zählt nicht mehr: Nach einer neuen Änderung steht wieder „Designsystem
 * geändert“. Ein gesendeter Auftrag, dessen Lauf unterbrochen oder unbekannt
 * endete, ohne dass der Hash gesetzt wurde, zählt auch nicht: Er lässt sich neu senden.
 */
export function applyDelivery(
  handoffs: readonly Pick<HandoffRecord, 'id' | 'prototype' | 'state' | 'outcome' | 'apply'>[],
  prototype: string,
  guidanceHash: string | undefined
): ApplyDelivery | undefined {
  if (guidanceHash === undefined) return undefined
  const record = handoffs.find(
    (one) => one.prototype === prototype && one.apply?.guidanceHash === guidanceHash && one.state !== 'discarded'
  )
  if (!record || record.state === 'discarded') return undefined
  const ended = record.outcome === 'interrupted' || record.outcome === 'unknown'
  if (record.state === 'sent' && ended && !record.apply?.applied) return undefined
  return { id: record.id, state: record.state }
}

/** Wie die Leiste am Prototyp steht, nach Vorrang (D17, D23, D27, D30). */
export type PrototypeBarState =
  | { kind: 'ignored' }
  | { kind: 'waiting'; handoff: string }
  | { kind: 'sent' }
  | { kind: 'changed'; held: boolean; hasSession: boolean }
  | { kind: 'tokens-waiting' }
  | { kind: 'current' }

interface BarFacts {
  /** „Ignoriert · Rückgängig“ gilt für diesen Prototyp, bis der Tab verlassen wird (D30). */
  ignored: boolean
  /** `undefined`: nicht verknüpft. */
  relation: 'changed' | 'current' | undefined
  tokensWaiting: boolean
  delivery: ApplyDelivery | undefined
  hasSession: boolean
}

export function prototypeBar({ ignored, relation, tokensWaiting, delivery, hasSession }: BarFacts): PrototypeBarState {
  if (ignored) return { kind: 'ignored' }
  if (relation === undefined) return { kind: 'current' }
  if (delivery?.state === 'waiting') return { kind: 'waiting', handoff: delivery.id }
  if (delivery?.state === 'sent' && relation === 'changed') return { kind: 'sent' }
  if (relation === 'changed') return { kind: 'changed', held: delivery?.state === 'held', hasSession }
  return tokensWaiting ? { kind: 'tokens-waiting' } : { kind: 'current' }
}

/** Die Wörter der Leiste nach dem Zustand; das erste ist das Zustandswort. */
export type BarWord = 'ignored' | 'waiting' | 'sent' | 'changed' | 'held' | 'no-session' | 'tokens-waiting'
/** Die Aktionen rechts in der Leiste. */
export type BarAction = 'undo' | 'hold' | 'ignore' | 'apply' | 'new-session'

/** Die Wörter der Leiste; „geändert“ tritt zurück, solange die Vorschau offen ist. */
export function barWords(bar: PrototypeBarState, previewOpen: boolean): BarWord[] {
  if (bar.kind === 'current') return []
  if (bar.kind !== 'changed') return [bar.kind]
  if (previewOpen) return []
  const held: BarWord[] = bar.held ? ['held'] : []
  return ['changed', ...held, ...(bar.hasSession ? [] : (['no-session'] as const))]
}

/** Die Aktionen der Leiste: „Übernehmen“ nur mit Session, sonst „Neue Session …“ (D27). */
export function barActions(bar: PrototypeBarState, previewOpen: boolean): BarAction[] {
  if (bar.kind === 'ignored') return ['undo']
  if (bar.kind === 'waiting') return ['hold']
  if (bar.kind !== 'changed' || previewOpen) return []
  return ['ignore', bar.hasSession ? 'apply' : 'new-session']
}

/** Bietet die Zeile „Übernehmen“ an: geändert und kein Auftrag dafür unterwegs. */
export function offersApply(state: string, delivery: ApplyDelivery | undefined): boolean {
  return state === 'changed' && delivery?.state !== 'waiting' && delivery?.state !== 'sent'
}

/** „Auf alle übernehmen (n)“ (D27): nur Prototypen, die „Übernehmen“ anbieten und eine Session haben. */
export function applyAllIds(
  rows: readonly { id: string; state: string; hasSession: boolean; delivery?: ApplyDelivery | undefined }[]
): string[] {
  return rows.filter((row) => row.hasSession && offersApply(row.state, row.delivery)).map(({ id }) => id)
}

/** Wie ein Auftrag der Vorschau ausging, für die Ergebniszeile. */
export type ApplyOutcome = 'sent' | 'waiting' | 'skipped' | 'failed'

/** Der Stand nach dem Senden als Ergebnis: Ein zurückgehaltener Auftrag ist nicht gesendet. */
export function outcomeOf(state: HandoffState | undefined): ApplyOutcome {
  if (state === 'sent') return 'sent'
  return state === 'waiting' ? 'waiting' : 'failed'
}

export interface ApplyTally {
  sent: number
  waiting: number
  skipped: number
  failed: number
}

/** „2 gesendet · 1 wartet · 1 ohne Session“ (D27). */
export function applyTally(outcomes: readonly ApplyOutcome[]): ApplyTally {
  const count = (what: ApplyOutcome) => outcomes.filter((one) => one === what).length
  return { sent: count('sent'), waiting: count('waiting'), skipped: count('skipped'), failed: count('failed') }
}
