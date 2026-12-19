/**
 * Vorschläge der Agenten je Fenster (M15, Ticket 61; ADR 0029, D28). Ein Agent reicht über
 * `as(agent).contribute` ein; was er direkt ändern darf, gilt sofort, alles andere wird ein offener
 * Vorschlag. Lesen, Annehmen, Ablehnen und Zurücknehmen einer Ablehnung bleiben beim Nutzer: Diese
 * Methoden hängen am Dienst selbst, nicht am Zugang eines Empfängers, und nehmen nie ein `as`.
 */
import type { WorkContextAccess, WorkContext } from '../../shared/work-contexts/model'
import type { AcceptInput, Contributions } from '../../shared/work-contexts/suggestions'
import type { WorkContextStore } from '../ports/work-context-store'
import { projectMethod } from './sessions'

type Access<T> = Promise<WorkContextAccess<T>>
type Refusal = Exclude<WorkContextAccess<never>, { value: never }>

export interface WorkContextSuggestions {
  /** Offene Vorschläge und die Herkunft der heutigen Fassungen. */
  contributions(environment: string, id: string): Access<Contributions>
  /** Nimmt an nach erneuter Prüfung von Basis, Zustand und den heutigen Rechten des Agenten. */
  accept(environment: string, id: string, suggestionId: string, input: AcceptInput): Access<WorkContext>
  /** Lehnt ab; der bestätigte Inhalt bleibt unverändert. */
  reject(environment: string, id: string, suggestionId: string): Access<true>
  reopenSuggestion(environment: string, id: string, suggestionId: string): Access<true>
}

export function suggestionMethods(
  store: WorkContextStore,
  projectOf: (environment: string) => Promise<{ projectId: string } | Refusal>
): WorkContextSuggestions {
  const inProject = projectMethod(projectOf)
  return {
    contributions: inProject((projectId, id: string) => store.contributions(projectId, id)),
    accept: inProject((projectId, id: string, suggestionId: string, input: AcceptInput) =>
      store.accept(projectId, id, suggestionId, input)
    ),
    reject: inProject((projectId, id: string, suggestionId: string) => store.reject(projectId, id, suggestionId)),
    reopenSuggestion: inProject((projectId, id: string, suggestionId: string) =>
      store.reopenSuggestion(projectId, id, suggestionId)
    )
  }
}
