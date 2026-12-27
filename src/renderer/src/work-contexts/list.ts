/**
 * Die Liste der Arbeitsstände eines Projekts (M15, Ticket 53; Clickdummy `documentList`): je
 * Stand Name, Zustand als Wort, Verknüpfungen und letzte Änderung, gefiltert nach Suche und
 * Zustand. Reine Logik ohne Vue; die Zeilen zeigen `WorkContextList.vue` in der Seitenleiste
 * und die Übersicht im Hauptbereich.
 */
import type { WorkContextSummary } from '../../../shared/work-contexts/model'
import { LIFECYCLE_STATES, type LifecycleState } from '../../../shared/work-contexts/lifecycle'

/** Die Zustände des Lebenszyklus (Ticket 57); jeder hat sein Wort unter `workContexts.states`. */
export const WORK_CONTEXT_STATES = LIFECYCLE_STATES
type WorkContextState = LifecycleState
/**
 * Die Zustände im Filter der Liste. Archivierte stehen nicht in der regulären Liste, sondern nur
 * im Archiv, das sich für sich durchsuchen lässt.
 */
export const FILTER_STATES = ['active', 'paused', 'completed'] as const satisfies readonly WorkContextState[]

/** Der Filter nach Zustand; `all` zeigt jeden der Liste. */
export type StateFilter = WorkContextState | 'all'

/** Was die Zeilen über einen Stand hinaus wissen müssen. */
export interface RowFacts {
  /** Der Zustand eines Stands. */
  state(summary: WorkContextSummary): WorkContextState
  /** Wie viele Features, Tickets, Branches oder Dateien verknüpft sind. */
  links(summary: WorkContextSummary): number
  /** Der Stand im Editor (`aria-current`). */
  current?: string | undefined
}

/** Die Wörter einer Zeile aus dem Katalog. */
interface RowTexts {
  states: Record<WorkContextState, string>
  /** Eine beschädigte Zeile des Bestands (S-03). */
  damaged: string
  links(count: number): string
  noLinks: string
  changed(when: string): string
  when(stamp: number): string
}

export interface WorkContextRow {
  id: string
  title: string
  state: WorkContextState
  /** Der Zustand als Wort. */
  workPackage?: true
  stateWord: string
  links: string
  changed: string
  /** Verknüpfungen und letzte Änderung in einer Zeile, hinter dem Zustandswort. */
  detail: string
  current: boolean
}

/** Zustand und Zahl der Verknüpfungen aus der Zusammenfassung; ohne Angabe aktiv und ohne. */
export const plainFacts = (current?: string): RowFacts => ({
  state: (summary) => summary.state ?? 'active',
  links: (summary) => summary.links ?? 0,
  current
})

const matches = (title: string, query: string): boolean => title.toLocaleLowerCase().includes(query)

/**
 * Die Zeilen, zuletzt geänderte zuerst. Die Suche trifft Teile des Namens ohne Rücksicht auf
 * Groß- und Kleinschreibung; der Zustandsfilter wirkt zusätzlich.
 */
export function workContextRows(
  summaries: readonly WorkContextSummary[],
  filter: { query: string; state: StateFilter },
  facts: RowFacts,
  texts: RowTexts
): WorkContextRow[] {
  const query = filter.query.trim().toLocaleLowerCase()
  return summaries
    .map((summary) => ({ summary, state: facts.state(summary) }))
    .filter(({ summary, state }) => matches(summary.title, query) && (filter.state === 'all' || filter.state === state))
    .sort((a, b) => b.summary.updated - a.summary.updated)
    .map(({ summary, state }) => {
      const count = facts.links(summary)
      const links = count ? texts.links(count) : texts.noLinks
      const changed = texts.changed(texts.when(summary.updated))
      return {
        ...(summary.purpose === 'package' && { workPackage: true as const }),
        id: summary.id,
        title: summary.title,
        state,
        stateWord: summary.damaged ? texts.damaged : texts.states[state],
        links,
        changed,
        detail: `${links} · ${changed}`,
        current: facts.current === summary.id
      }
    })
}

/** Leer, weil es keinen Stand gibt, oder weil Suche und Filter keinen treffen. */
export const emptyKind = (total: number): 'empty' | 'noMatch' => (total ? 'noMatch' : 'empty')
