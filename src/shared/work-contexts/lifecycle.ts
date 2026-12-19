/**
 * Lebenszyklus eines Arbeitsstands (M15, Ticket 57; D11, D32, D33, ADR 0027). Vier Zustände, als
 * Wort gezeigt: aktiv, pausiert, abgeschlossen, archiviert. Den Zustand ändert nur der Nutzer; er
 * liegt außerhalb der Revisionen wie Rechte und Struktur und beendet keine Session.
 *
 * - Pausiert: Der Nutzer bearbeitet weiter; automatische Änderungen und Agenten schreiben nicht.
 * - Abgeschlossen und archiviert: Niemand ändert den Inhalt, erst nach Wiederaufnahme bzw.
 *   Wiederherstellung. Gelesen wird in allen vier Zuständen nach den Rechten.
 * - Archivieren merkt sich den Zustand davor; Wiederherstellen kehrt genau dorthin zurück.
 */
import * as v from 'valibot'

export const LIFECYCLE_STATES = ['active', 'paused', 'completed', 'archived'] as const
export type LifecycleState = (typeof LIFECYCLE_STATES)[number]
export const lifecycleStateSchema = v.picklist(LIFECYCLE_STATES)

/** Was der Nutzer am Zustand tun kann; `resume` gilt für pausierte und abgeschlossene Stände. */
const LIFECYCLE_ACTIONS = ['pause', 'resume', 'complete', 'archive', 'restore'] as const
export type LifecycleAction = (typeof LIFECYCLE_ACTIONS)[number]
export const lifecycleActionSchema = v.picklist(LIFECYCLE_ACTIONS)

/** Der Zustand mit dem vor dem Archivieren; `previous` fehlt außerhalb des Archivs. */
export interface Lifecycle {
  state: LifecycleState
  previous?: Exclude<LifecycleState, 'archived'> | undefined
}

/** Der Zustand nach `action`, oder `undefined`, wenn sie in diesem Zustand nicht gilt. */
export function nextLifecycle({ state, previous }: Lifecycle, action: LifecycleAction): Lifecycle | undefined {
  switch (action) {
    case 'pause':
      return state === 'active' ? { state: 'paused' } : undefined
    case 'resume':
      return state === 'paused' || state === 'completed' ? { state: 'active' } : undefined
    case 'complete':
      return state === 'active' || state === 'paused' ? { state: 'completed' } : undefined
    case 'archive':
      return state === 'archived' ? undefined : { state: 'archived', previous: state }
    case 'restore':
      return state === 'archived' ? { state: previous ?? 'active' } : undefined
  }
}

/** Die Aktionen, die im Zustand gelten, in der Reihenfolge der Oberfläche. */
export const lifecycleActions = (lifecycle: Lifecycle): LifecycleAction[] =>
  LIFECYCLE_ACTIONS.filter((action) => nextLifecycle(lifecycle, action))

/** Wer schreibt: der Nutzer selbst oder etwas anderes (Agent, ungeklärte Identität, Automatik). */
type WriterKind = 'user' | 'other'

/**
 * Ob der bestätigte Inhalt in diesem Zustand geändert werden darf; `paused` und `closed` sind die
 * Gründe der Ablehnung (`ACCESS_REASONS`). Die Rechte prüft danach `checkAccess`.
 */
export function lifecycleBlocks(state: LifecycleState, writer: WriterKind): 'paused' | 'closed' | undefined {
  if (state === 'completed' || state === 'archived') return 'closed'
  return state === 'paused' && writer === 'other' ? 'paused' : undefined
}

/** Wie eine Session mit neuen Fassungen einer Wissensquelle umgeht (D14, D33; Ticket 63). */
export const SOURCE_MODES = ['dynamic', 'fixed'] as const
type SourceMode = (typeof SOURCE_MODES)[number]

/** Die Vorbelegung für eine neue Quelle: aktiv dynamisch, sonst fest (D33). */
export const sourceDefault = (state: LifecycleState): SourceMode => (state === 'active' ? 'dynamic' : 'fixed')

/**
 * Die geltende Wahl einer Quelle: eine getroffene bleibt bei jedem Zustandswechsel, ohne Wahl gilt
 * die Vorbelegung des heutigen Zustands. Gespeichert wird nur die getroffene Wahl.
 */
export const sourceMode = (state: LifecycleState, chosen?: SourceMode): SourceMode => chosen ?? sourceDefault(state)
