/**
 * Sessions und Arbeitsstände (M15, Ticket 58; D10, D12, D22, D31, D47, D48, D54, ADR 0029). Eine
 * Session hat höchstens ein Schreibziel; jede Beziehung hält drei Dinge getrennt: den Startort
 * (`origin`), die heutige Rolle (`role`) und die tatsächlich verwendeten Fassungen (Verwendungen).
 * Ein angehängter Grundkontext ist nur vorbereitet (`attached`); erst ein ausdrücklich gesendeter
 * Auftrag ergibt eine Verwendung. Öffnen, Auswahl, Entfernen oder Abbruch belegen nichts.
 *
 * Ticket 59 (Übergabe und Agentenwechsel) baut auf denselben Zeilen und Wörtern auf.
 */
import * as v from 'valibot'
import { deletedRefSchema } from './deletion'

const id = v.pipe(v.string(), v.uuid())
const key = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))
const stamp = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const revision = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const digest = v.pipe(v.string(), v.regex(/^[0-9a-f]{16}$/))

/** `target`: das Schreibziel der Session; `none`: früher zugeordnet oder Anhang entfernt. */
const SESSION_ROLES = ['target', 'none'] as const

/** Die bestätigbare Fassung eines angehängten Grundkontexts. */
export const attachedSchema = v.object({ revision, digest })
export type Attached = v.InferOutput<typeof attachedSchema>

export const sessionLinkSchema = v.object({
  session: key,
  contextId: id,
  /** Hier gestartet: die Session entstand aus diesem Stand oder für ihn. */
  origin: v.boolean(),
  role: v.picklist(SESSION_ROLES),
  attached: v.optional(attachedSchema),
  /** Anbieterinstanz und Konto beim Anhängen; eine andere Identität verlangt neue Bestätigung. */
  instance: key,
  account: key,
  created: stamp,
  updated: stamp
})
export type SessionLink = v.InferOutput<typeof sessionLinkSchema>

/**
 * Eine Verwendung: der Auftrag `commandId` nahm die Fassung `revision` mit. `pending` zwischen
 * Prüfung und Antwort des Anbieters, `sent` angenommen, `unclear` ungewiss (keine Wiederholung).
 */
export const contextUseSchema = v.object({
  session: key,
  contextId: id,
  revision,
  commandId: key,
  outcome: v.picklist(['pending', 'sent', 'unclear']),
  at: stamp
})
export type ContextUse = v.InferOutput<typeof contextUseSchema>

export const sessionLinksSchema = v.object({
  links: v.array(sessionLinkSchema),
  uses: v.array(contextUseSchema),
  /** Endgültig gelöschte Stände der Sessions, nur als Kennung (Ticket 72): „Quelle gelöscht“. */
  deleted: v.optional(v.array(deletedRefSchema))
})
export type SessionLinks = v.InferOutput<typeof sessionLinksSchema>

/** Was die Oberfläche zum Anhängen nennt; Instanz und Konto bestimmt der Hauptprozess. */
export const attachRequestSchema = v.object({
  contextId: id,
  session: key,
  attached: v.optional(attachedSchema),
  origin: v.boolean()
})

/**
 * Wie eine Session zu einem Stand steht, als geschlossene Menge (D54). Mit Fassung: `attached`,
 * `used`, `unclear`, `earlier-used`. Ohne: `recheck` (angehängt, aber geändert oder leer), `revoked`,
 * `without`, `started-here`, `earlier`.
 */
export type Relation =
  | { kind: 'attached' | 'used' | 'unclear' | 'earlier-used'; revision: number }
  | { kind: 'recheck' | 'revoked' | 'without' | 'started-here' | 'earlier' }

/** Was die Oberfläche heute über den Stand weiß: Fassung und Prüfsumme des Grundkontexts, Widerruf. */
interface LiveState {
  attachable?: Attached | undefined
  revoked: boolean
}

/** Die letzte nachgewiesene Verwendung dieser Session für diesen Stand. */
function lastUse(link: SessionLink, uses: readonly ContextUse[]): ContextUse | undefined {
  return uses
    .filter((use) => use.session === link.session && use.contextId === link.contextId && use.outcome !== 'pending')
    .sort((a, b) => a.at - b.at)
    .at(-1)
}

/** Die Beziehung des Schreibziels: Widerruf, angehängte Fassung, verwendete oder keine. */
function targetRelation(link: SessionLink, used: ContextUse | undefined, live: LiveState): Relation {
  if (live.revoked) return { kind: 'revoked' }
  if (link.attached) {
    const same = live.attachable?.revision === link.attached.revision && live.attachable.digest === link.attached.digest
    return same ? { kind: 'attached', revision: link.attached.revision } : { kind: 'recheck' }
  }
  if (used) return { kind: used.outcome === 'unclear' ? 'unclear' : 'used', revision: used.revision }
  return { kind: 'without' }
}

/** Ursprung, heutige Rolle und verwendete Fassung getrennt gelesen; Widerruf geht vor (D54). */
export function relationOf(link: SessionLink, uses: readonly ContextUse[], live: LiveState): Relation {
  const used = lastUse(link, uses)
  if (link.role === 'target') return targetRelation(link, used, live)
  if (used) return { kind: 'earlier-used', revision: used.revision }
  return { kind: link.origin ? 'started-here' : 'earlier' }
}

/** Darf der Auftrag mit Kontext hinaus: nur eine angehängte, unveränderte Fassung. */
export const sendable = (relation: Relation): boolean => relation.kind === 'attached'

/** Warum ein Stand vorgeschlagen wird, in dieser Rangfolge (D10). */
export type SuggestionReason = 'ticket' | 'feature' | 'checkout' | 'recent'

/** Ein möglicher Stand mit seinen Bezügen zum Startort. */
interface Candidate {
  id: string
  ticket?: boolean
  feature?: boolean
  /** Der Arbeitskopie oder ihrem Branch zugeordnet. */
  checkout?: boolean
  /** Zeitpunkt der letzten Verwendung in einer Session. */
  lastUsed?: number | undefined
}

/** Ein Vorschlag, ein begründeter Gleichstand zur Wahl oder keiner: Schnellstart ohne Zuordnung. */
export type ContextSuggestion =
  | { kind: 'none' }
  | { kind: 'single'; id: string; reason: SuggestionReason }
  | { kind: 'tie'; ids: string[]; reason: SuggestionReason }

const decided = (ids: string[], reason: SuggestionReason): ContextSuggestion =>
  ids.length === 1 ? { kind: 'single', id: ids[0]!, reason } : { kind: 'tie', ids, reason }

/** Ticket vor Feature vor Branch oder Worktree vor letzter Verwendung; ein Vorschlag aktiviert nichts. */
export function suggestContext(candidates: readonly Candidate[]): ContextSuggestion {
  for (const reason of ['ticket', 'feature', 'checkout'] as const) {
    const ids = candidates.filter((candidate) => candidate[reason]).map((candidate) => candidate.id)
    if (ids.length) return decided(ids, reason)
  }
  const times = candidates.map((candidate) => candidate.lastUsed ?? -1)
  const latest = Math.max(-1, ...times)
  if (latest < 0) return { kind: 'none' }
  return decided(
    candidates.filter((candidate) => candidate.lastUsed === latest).map((candidate) => candidate.id),
    'recent'
  )
}
