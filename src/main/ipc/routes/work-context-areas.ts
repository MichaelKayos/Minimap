/**
 * Alle Routen der Arbeitsstände (M15) an einer Stelle, damit `routeAll` mit jedem neuen Bereich nicht
 * weiter wächst: Bestand und Freigaben, Wissensquellen, Ableitungen, Ereignisse, Austausch,
 * endgültiges Löschen und der optionale lokale MCP-Zugang (Ticket 69).
 */
import type { Disposable } from '../../ports/disposable'
import type { AppRouter } from '../sender'
import type { McpAccess, WorkContexts } from '../../work-contexts'
import { routeWorkContextDeletion } from './work-context-deletion'
import { routeWorkContextDerivations } from './work-context-derivations'
import { boardFeed, routeWorkContextEvents } from './work-context-events'
import { routeWorkContextExchange } from './work-context-exchange'
import { routeWorkContextMcp } from './work-context-mcp'
import { announceSettled } from './work-context-settled'
import { routeWorkContextSources } from './work-context-sources'
import { routeWorkContexts } from './work-contexts'

/** Was die Routen brauchen; ohne Import aus `./all`, das diese Datei aufruft. */
type Parts = Parameters<typeof boardFeed>[0] & {
  workContexts: WorkContexts
  workContextMcp: McpAccess
  registry: Parameters<typeof routeWorkContexts>[2] & Parameters<typeof routeWorkContextEvents>[2]
  nativeSessions: Parameters<typeof routeWorkContexts>[3] & Parameters<typeof routeWorkContextEvents>[3]
}

export function routeWorkContextAreas(router: AppRouter, parts: Parts): Disposable[] {
  const { workContexts, registry, nativeSessions } = parts
  return [
    routeWorkContexts(router, workContexts, registry, nativeSessions),
    routeWorkContextSources(router, workContexts, registry, nativeSessions),
    routeWorkContextDerivations(router, workContexts, registry, nativeSessions),
    routeWorkContextEvents(router, workContexts, registry, nativeSessions, boardFeed(parts)),
    routeWorkContextExchange(router, workContexts, registry),
    routeWorkContextDeletion(router, workContexts, registry),
    routeWorkContextMcp(router, parts.workContextMcp, registry),
    announceSettled(workContexts, registry)
  ]
}
