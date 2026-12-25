/**
 * Ob es eine Seite des Hauptbereichs heute noch gibt: ihr Feature, Epic, Ticket, Release, Worktree oder Arbeitsstand. Das fragen
 * Zurück und Vor (`use-view-history.ts`) und ein gespeichertes Whiteboard (`use-whiteboard-page.ts`).
 */
import { pageResolves, type PageFacts } from '../frame/pages'
import type { View } from '../frame/view-history'
import { useCostsStore } from '../stores/costs'
import { useReleasesStore } from '../stores/releases'
import { useWorkContextsStore } from '../stores/work-contexts'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { useWorktreesStore } from '../stores/worktrees'

export function usePageExists() {
  const board = useWorkflowStateStore()
  const worktrees = useWorktreesStore()
  const workContexts = useWorkContextsStore()
  const costs = useCostsStore()
  const releases = useReleasesStore()

  const featureExists = (id: string): boolean => board.features.some((one) => one.id === id)

  /** Das Epic gibt es noch: eingetragen oder von einem Feature genannt (solange Konfiguration und Stand fehlen, gilt es). */
  const epicExists = (id: string): boolean =>
    !board.config ||
    !board.snapshot ||
    board.config.epics.some((one) => one.id === id) ||
    board.features.some((one) => one.epic === id)

  /** Ein Ticket gibt es noch; solange der Stand fehlt, gilt es (wie beim Review). */
  const ticketExists = (path: string): boolean =>
    !board.snapshot || board.tickets.some((ticket) => ticket.path === path)

  /** Eine Session hat noch Verbrauch im zuletzt gelesenen Stoff der Kosten; ohne ihn gilt sie (kosten/07). */
  const sessionExists = (id: string): boolean =>
    !costs.data || costs.data.sessions.some(({ sessionId }) => sessionId === id)

  // Ein Arbeitsstand nur aus dem Projekt dieses Fensters (M15, D50).
  const facts: PageFacts = {
    featureExists,
    epicExists,
    ticketExists,
    sessionExists,
    releaseExists: releases.exists,
    workContextExists: (id) => workContexts.exists(id)
  }

  /** Einen aufgeräumten Worktree gibt es nicht mehr; der Hauptordner bleibt (worktree-management/09). */
  const worktreeExists = (shown: string | null): boolean =>
    shown === null || worktrees.worktrees.some(({ path }) => path === shown)

  /** Für eine Seite, nicht für eine Anordnung von Feldern. */
  function exists(view: Exclude<View, { kind: 'open' }>): boolean {
    if (view.kind === 'review') return ticketExists(view.path)
    if (view.kind === 'worktree') return worktreeExists(view.path)
    return pageResolves(view, facts)
  }

  return { exists }
}
