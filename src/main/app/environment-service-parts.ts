/**
 * Die Dienste je Umgebung im Zusammenbau (agenten-zugriff/54). Ein neuer Dienst braucht hier seine Definition und in
 * `KernelServices` seinen Namen; Tor, Tür und Fensterrouten bekommen den ganzen Auflöser, dort ändert sich nichts.
 */
import { createEnvironmentServices } from '../environment'
import type { AbsolutePath } from '../../shared/brands'
import type { ContributedWorkflows } from '../ports/contributed-workflows'
import type { KernelServices, ServiceDefinitions, ServiceViewer, SharedService } from '../ports/environment-services'
import type { TextSearch } from '../ports/text-search'
import {
  createFileSearches,
  createTextSearches,
  createMarkdownIndexes,
  createFileWatchings,
  type FileWatchingParts
} from '../explorer'
import { createProjectMaps, type ProjectMapParts } from '../project-map'
import { createProjectKits, type ProjectKitParts } from '../setup'
import {
  createAgentBoard,
  createBoardDecisions,
  createBoardFeatures,
  createBoardFeeds,
  createBoardLookups,
  createBoardSettings,
  createQuickAcceptances,
  createRequirementsImports,
  createReviewReadings,
  createReviewWriting,
  createTicketImages,
  followUnattended,
  type BoardDecisionsParts,
  type BoardFeaturesParts,
  type BoardSettingsParts,
  type EnvironmentRuns,
  type ReviewReadingParts
} from '../workflow'
import { readAgentProfile } from '../agent-profiles'
import {
  createWorkflowAssistants,
  createWorkflowReadings,
  createWorkflowWritings,
  type WorkflowAssistantParts,
  type WorkflowWritingParts
} from '../workflows'

interface ServiceSources {
  board: BoardFeaturesParts &
    BoardSettingsParts &
    Pick<BoardDecisionsParts, 'registry' | 'workflows'> &
    Parameters<typeof createBoardFeeds>[0]
  explorer: FileWatchingParts & { textSearch: TextSearch }
  projectKit: ProjectKitParts
  projectMap: ProjectMapParts
  reviewReading: ReviewReadingParts
  requirementsImport: Parameters<typeof createRequirementsImports>[0]
  /** Anbieter und Leasing des Assistenten der Workflows; sie entstehen erst mit den Routen. */
  assistant: WorkflowAssistantParts['runtime']
  /** Die Warteschlange je Projekt für Bibliothek, Skills und Einrichtung. */
  projectWrites: WorkflowWritingParts['projectWrites']
  /** Die Workflows aus Erweiterungen (ADR 0068). */
  contributedWorkflows: ContributedWorkflows
  /** Entsteht erst mit den Routen, darum erst beim Anlegen gefragt. */
  workflowRuns: EnvironmentRuns['create']
}

const hasAgent: WorkflowAssistantParts['hasAgent'] = async (files, environment, id) => {
  const read = await readAgentProfile(files, environment, id)
  return 'profile' in read && !!read.profile
}

/** Je Name, wie der Dienst entsteht. */
function kernelServices({
  assistant,
  board,
  contributedWorkflows,
  explorer,
  projectKit,
  projectMap,
  projectWrites,
  requirementsImport,
  reviewReading,
  workflowRuns
}: ServiceSources): ServiceDefinitions<KernelServices> {
  const createImports = createRequirementsImports(requirementsImport)
  /** Die Worktrees der Umgebung gelten auch ohne Fenster, solange der Dienst lebt (workflow-board/71). */
  const withWorktrees = <T>(environment: AbsolutePath, seen: (caller: ServiceViewer) => T): SharedService<T> => {
    const worktrees = board.board.state.followWorktrees?.(environment)
    return { for: seen, dispose: () => worktrees?.dispose() }
  }
  const feeds = createBoardFeeds(board)
  const readings = createReviewReadings(reviewReading)
  const followed: ReturnType<typeof createBoardFeeds> = (environment) => {
    const service = feeds(environment)
    const following = followUnattended(board, environment)
    return {
      for: service.for,
      dispose() {
        following.dispose()
        service.dispose?.()
      }
    }
  }
  return {
    // Hält selbst nur die Worktrees: Gedächtnis und Warteschlange der Nummern gehören dem Board.
    board: { create: (environment) => withWorktrees(environment, createAgentBoard(board)) },
    // Hält auch nur die Worktrees; entschieden wird in der Warteschlange der Prüfung.
    boardDecisions: {
      create: (environment) =>
        withWorktrees(environment, createBoardDecisions({ ...reviewReading, ...board }, environment))
    },
    // Hält ebenso nur die Worktrees; geschrieben wird in der Warteschlange des Boards.
    boardFeatures: { create: (environment) => withWorktrees(environment, createBoardFeatures(board, environment)) },
    // Folgt dem Board, solange die Umgebung offen ist: Ereignisse und Prüfläufe brauchen es auch ohne Fenster.
    boardFeed: { fromOpening: true, create: followed },
    // Hält nichts: Jede Frage liest neu.
    boardLookup: { create: createBoardLookups(board) },
    // Hält nichts; Konfiguration und Vorlagen schreiben je Umgebung nacheinander.
    boardSettings: { create: createBoardSettings(board) },
    // Hält je beobachtetem Ordner einen Wächter und je Datei einen Zeitgeber, solange jemand folgt.
    fileWatching: { create: createFileWatchings(explorer) },
    fileSearch: { create: createFileSearches(explorer) },
    textSearch: { create: createTextSearches(explorer) },
    markdownIndex: { create: createMarkdownIndexes(explorer) },
    // Hält nur die Warteschlange der Klicks: Jeder Aufruf liest neu.
    projectKit: { create: createProjectKits(projectKit) },
    projectMap: { create: createProjectMaps(projectMap) },
    // Hält auch nur die Worktrees; was gespeichert ist, steht im Profil.
    reviewReading: { create: (environment) => withWorktrees(environment, readings(environment).for) },
    // Hält wieder nur die Worktrees; geschrieben wird in der Warteschlange der Prüfung.
    reviewWriting: {
      create: (environment) =>
        withWorktrees(environment, createReviewWriting({ ...board, ...reviewReading, board: board.board }, environment))
    },
    // Hält auch nur die Worktrees: Jeder Aufruf liest das Bild neu.
    images: { create: (environment) => withWorktrees(environment, createTicketImages(board, environment)) },
    // Hält die gelesenen Quellen, bis ihr Import fertig ist, und die Worktrees, aus denen importiert werden darf.
    requirementsImport: {
      create(environment) {
        const imports = createImports(environment)
        const followed = withWorktrees(environment, (caller) => imports.for(caller))
        return {
          for: followed.for,
          dispose() {
            followed.dispose?.()
            imports.dispose?.()
          }
        }
      }
    },
    // Hält je Abnahme den Text des Tickets davor, bis ihre Frist um ist.
    quickAcceptance: { create: createQuickAcceptances(board) },
    // Hält nichts: Jede Frage ist ein eigener Lauf, der mit ihrem Aufrufer endet.
    workflowAssistant: { create: createWorkflowAssistants({ files: board.files, runtime: assistant, hasAgent }) },
    // Hält nichts: Jede Frage liest die Bibliothek neu.
    workflowReading: { create: createWorkflowReadings({ files: board.files, contributed: contributedWorkflows }) },
    // Hält nichts; geschrieben wird in der Warteschlange des Projekts.
    workflowWriting: { create: createWorkflowWritings({ files: board.files, projectWrites, hasAgent }) },
    // Hält den Laufmonitor: Er tickt, solange die Umgebung offen ist, auch wenn niemand fragt.
    workflowRuns: { fromOpening: true, create: workflowRuns }
  }
}

type ResolverParts = Omit<Parameters<typeof createEnvironmentServices<KernelServices>>[0], 'services'>

export const composeEnvironmentServices = (sources: ServiceSources, parts: ResolverParts) =>
  createEnvironmentServices({ ...parts, services: kernelServices(sources) })
