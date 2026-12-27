/**
 * Zuordnung von Arbeitsständen und Arbeitskopien je Fenster (M15, Ticket 75; ADR 0032). Die
 * Arbeitskopie bestimmt der Hauptprozess aus dem Ordner selbst: Er bindet ihn wie den Ordner eines
 * Fensters (49) und ordnet nur zu, wenn er eindeutig zum Projekt dieses Fensters gehört: derselbe
 * gemeinsame Git-Ordner (ein Worktree desselben Repositorys) und dieselbe Projektbindung. Ein
 * fremder Ordner ergibt `invalid` und wird nicht gebunden, ein unklarer `relink`. Gelesen wird nur aus dem Bestand und den
 * Dateien; nichts wird in einen Ordner geschrieben, kein Git-Befehl gestartet, kein Prozess bewegt.
 *
 * Jede Zuordnung zeigt ihren Zustand am zuletzt bekannten Ort: Liegt dort heute ein anderer Ordner
 * (neue Kopie am alten Pfad), ist sie `replaced` und geht nicht auf die neue Kopie über.
 */
import type { Assignment, ObservedFolder } from '../../shared/work-contexts/assignments'
import { assignmentStatus } from '../../shared/work-contexts/assignments'
import type { CheckoutFacts } from '../../shared/work-contexts/binding'
import type { WorkContextAccess } from '../../shared/work-contexts/model'
import type { WorkContextStore } from '../ports/work-context-store'
import { checkoutFacts, type FactFiles } from './checkout-facts'

type Access<T> = Promise<WorkContextAccess<T>>
type Refusal = Exclude<WorkContextAccess<never>, { value: never }>
type Bound = { projectId: string; checkoutId: string; facts: { anchor: string } }

export interface WorkContextAssignments {
  /** Alle Paare des Projekts mit dem heutigen Zustand der Arbeitskopie; beide Leserichtungen. */
  assignments(environment: string): Access<Assignment[]>
  /** Ordnet den Stand der Arbeitskopie unter `path` zu; sie muss zum Projekt des Fensters gehören. */
  assign(environment: string, id: string, path: string): Access<true>
  unassign(environment: string, id: string, checkoutId: string): Access<true>
}

function observed(facts: CheckoutFacts | undefined): ObservedFolder {
  if (!facts) return { kind: 'none' }
  return facts.kind === 'unreadable' ? facts : { kind: 'folder', folder: facts.folder }
}

export function assignmentMethods(
  store: WorkContextStore,
  files: FactFiles,
  projectOf: (environment: string) => Promise<Bound | Refusal>
): WorkContextAssignments {
  return {
    async assignments(environment) {
      const project = await projectOf(environment)
      if ('reason' in project) return project
      const reply = await store.assignments(project.projectId)
      if (!('value' in reply)) return reply
      // Je Pfad einmal beobachten, auch wenn mehrere Stände dieselbe Kopie nennen.
      const seen = new Map<string, Promise<ObservedFolder>>()
      const look = (path: string) => {
        const known = seen.get(path)
        if (known) return known
        const fresh = checkoutFacts(path, files).then(observed)
        seen.set(path, fresh)
        return fresh
      }
      const value = await Promise.all(
        reply.value.map(async ({ folder, ...pair }) => ({
          ...pair,
          status: assignmentStatus(folder, await look(pair.path)),
          here: pair.checkoutId === project.checkoutId
        }))
      )
      return { value }
    },
    async assign(environment, id, path) {
      const project = await projectOf(environment)
      if ('reason' in project) return project
      const facts = await checkoutFacts(path, files)
      if (!facts) return { reason: 'unavailable' }
      // Ein Ordner eines anderen Repositorys wird gar nicht erst gebunden.
      if (facts.kind !== 'unreadable' && facts.anchor !== project.facts.anchor) return { reason: 'invalid' }
      const bound = await store.bind(facts)
      if (!('value' in bound)) return bound
      if (bound.value.kind !== 'bound') return { reason: 'relink', cause: bound.value.cause }
      if (facts.kind === 'unreadable' || bound.value.projectId !== project.projectId) return { reason: 'invalid' }
      const checkout = { checkoutId: bound.value.checkoutId, path: facts.path, folder: facts.folder }
      return store.assign(project.projectId, id, checkout)
    },
    async unassign(environment, id, checkoutId) {
      const project = await projectOf(environment)
      return 'reason' in project ? project : store.unassign(project.projectId, id, checkoutId)
    }
  }
}
