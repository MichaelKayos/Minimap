import { createEnvironmentServices } from '@src/main/environment'
import type { BoardDecisions } from '@src/main/ports/board-decisions'
import type { BoardFeatures } from '@src/main/ports/board-features'
import type { BoardFeed } from '@src/main/ports/board-feed'
import type { BoardLookup } from '@src/main/ports/board-lookup'
import type { BoardSettings } from '@src/main/ports/board-settings'
import type { AgentBoard } from '@src/main/ports/board-tickets'
import type { WindowConnection } from '@src/main/ports/connection'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'
import type {
  EnvironmentServices,
  KernelServices,
  ServiceDefinitions,
  SharedService
} from '@src/main/ports/environment-services'
import type { FileWatcher } from '@src/main/ports/file-watcher'
import type { MarkdownSource } from '@src/main/ports/markdown-source'
import type { ProjectKit } from '@src/main/ports/project-kit'
import type { ProjectMap } from '@src/main/ports/project-map'
import type { QuickAcceptance } from '@src/main/ports/quick-acceptance'
import type { RequirementsImport } from '@src/main/ports/requirements-import'
import type { PathPlatform } from '@src/shared/path-containment'
import type { ReviewReading } from '@src/main/ports/review-reading'
import type { ReviewWriting } from '@src/main/ports/review-writing'
import type { WorkflowReading } from '@src/main/ports/workflow-reading'
import type { WorkflowRuns } from '@src/main/ports/workflow-runs'
import type { WorkflowWriting } from '@src/main/ports/workflow-writing'
import { createProjectMaps, type ProjectMapParts } from '@src/main/project-map'
import {
  createAgentBoard,
  createAssignments,
  createBoard,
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
  workflowDefaults,
  type ReviewSources
} from '@src/main/workflow'
import {
  createWorkflowAssistants,
  createWorkflowReadings,
  createWorkflowWritings,
  type AssistantRuntime
} from '@src/main/workflows'
import { createSerially, type Serially } from '@src/shared/util/serially'
import type { BoardState } from '@src/main/workflow/board'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import type { ViewWithChanges } from '@src/shared/workflow/worktree-tickets'
import { fakeFileWatcher } from './file-watcher'
import { fakeGit } from './git'
import { memoryImportPlanner } from './import-planner'
import { memoryMarkdownSource } from './markdown-source'
import { kitService } from './project-kit'
import { workflowStores } from './workflow-profile'

interface OpenWindow {
  page: WindowConnection
  environment: { path: AbsolutePath; name: string }
}

/**
 * Das echte Board über diesen Dateien (workflow-board/67). `windows`: die offenen Fenster; `worktrees`: was eines von
 * ihnen gemeldet hat, ohne hat keines gemeldet.
 */
export function boardParts(
  files: EnvironmentFiles,
  windows: readonly OpenWindow[] = [],
  worktrees?: readonly ViewWithChanges[],
  watcher: FileWatcher = fakeFileWatcher()
) {
  const stores = workflowStores()
  const log = { error: () => {} }
  const board = createBoard({
    files,
    watcher,
    log,
    boardConfig: stores.boardConfig,
    reviewProfile: stores.reviewProfile,
    localTemplates: '/profil/templates',
    assignments: createAssignments(files, stores.reviewProfile, { head: async () => ({ reason: 'failed' }) }),
    worktreesOf: () => worktrees ?? [],
    worktreesKnown: () => worktrees !== undefined
  })
  const registry = {
    environmentPages: () => [...windows],
    environmentOf: ({ id }: { id: string }) => windows.find(({ page }) => page.id === id)?.environment ?? null
  }
  return {
    ...stores,
    ...{ files, board, registry, log, pathPlatform: 'posix' as PathPlatform },
    appFiles: { file: (...names: string[]) => absolutePath(['/profil', ...names].join('/')) }
  }
}

/** Dieselben Teile ohne ein Fenster; der Ordner der Tickets liegt in dieser Umgebung unter `root`. */
export function boardPartsAt(files: EnvironmentFiles, place: { environment: AbsolutePath; root: string }) {
  const parts = boardParts(files)
  parts.boardConfig.save(place.environment, { ...workflowDefaults('de'), root: place.root })
  return parts
}

/** Das Board für `board.*`, ohne ein Fenster; mit `place` liegt sein Ordner in dieser Umgebung unter `root`. */
export const boardOver = (files: EnvironmentFiles, place?: { environment: AbsolutePath; root: string }): AgentBoard =>
  createAgentBoard(place ? boardPartsAt(files, place) : boardParts(files))

const unasked = async (): Promise<never> => {
  throw new Error('Dieser Test fragt diesen Dienst nicht.')
}

/** Dasselbe für eine Frage ohne Warten. */
const refuse = (): never => {
  throw new Error('Dieser Test fragt diesen Dienst nicht.')
}

/** Kein Test über diesem Auflöser importiert Anforderungen. */
const noImport: RequirementsImport = {
  open: unasked,
  survey: unasked,
  preview: unasked,
  run: unasked,
  release: () => {},
  watch: () => ({ dispose: () => {} })
}

/** Kein Test über diesem Auflöser nimmt schnell ab. */
const noQuick: QuickAcceptance = { accept: unasked, undo: unasked }

/** Kein Test über diesem Auflöser schreibt an Features. */
const noFeatures: BoardFeatures = {
  ...{ worktreesKnown: refuse, create: unasked, edit: unasked, assignEpic: unasked, sunset: unasked },
  ...{ revive: unasked, linkSession: unasked, unlinkSessions: unasked, linkEpicSession: refuse },
  mark: unasked
}
/** Kein Test über diesem Auflöser entscheidet über Tickets. */
const noDecisions: BoardDecisions = {
  ...{ decide: unasked, acceptQuickly: unasked, adoptReview: unasked, setIndependentReview: refuse }
}
/** Kein Test über diesem Auflöser folgt dem Board oder schlägt etwas nach. */
const noFeed: BoardFeed = { board: refuse, config: refuse, templates: refuse }
const noLookup: BoardLookup = {
  rootProblem: unasked,
  existing: unasked,
  templatePlan: unasked,
  ticketCopy: unasked,
  reviewHistory: refuse
}
/** Kein Test über diesem Auflöser richtet das Board ein. */
const noSettings: BoardSettings = {
  ...{ setReviewHistory: refuse, saveConfig: unasked, storeConfigInRepo: unasked },
  ...{ saveTemplate: unasked, deleteTemplate: unasked, seedTemplates: unasked }
}
/** Kein Test über diesem Auflöser liest die Prüfung eines Tickets. */
const noReview: ReviewReading = {
  ...{ evidence: unasked, asset: unasked, extraChoices: unasked, returns: unasked, changedSince: unasked },
  ...{ independent: unasked, runbook: unasked, notes: unasked, design: unasked, assignment: unasked }
}
/** Kein Test über diesem Auflöser schreibt zur Prüfung eines Tickets. */
const noReviewWriting: ReviewWriting = {
  ...{ reportBug: unasked, changeEvidence: unasked, chooseExtra: unasked, saveRunbook: unasked },
  ...{ changeNotes: unasked, beginAssignment: unasked }
}
/** Kein Test über diesem Auflöser liest Workflows. */
const noWorkflows: WorkflowReading = {
  ...{ list: unasked, open: unasked, version: unasked, inspect: refuse, exportFile: unasked, skillState: unasked }
}
/** Kein Test über diesem Auflöser schreibt Workflows. */
const noWorkflowWriting: WorkflowWriting = {
  ...{ create: unasked, save: unasked, copy: unasked, rename: unasked, archive: unasked, remove: unasked },
  ...{ publish: unasked, restore: unasked, importDraft: unasked },
  ...{ skillWrite: unasked, skillRename: unasked, skillRemove: unasked }
}
const noMap: ProjectMap = { map: refuse, plans: unasked }
const noKit: ProjectKit = { status: unasked, preview: unasked, write: unasked, remove: unasked }
/** Kein Test über diesem Auflöser fragt die Läufe. */
export const noWorkflowRuns = (): SharedService<WorkflowRuns> => ({
  for: () => ({
    ...{ list: unasked, basis: unasked, preview: unasked, start: unasked, control: unasked, repeat: unasked },
    ...{
      worktrees: () => [],
      testService: unasked,
      grant: unasked,
      revoke: unasked,
      saveSecret: unasked,
      triggers: unasked,
      activate: unasked
    },
    requests: {
      ask: unasked,
      of: unasked,
      withdraw: refuse,
      pending: unasked,
      decide: unasked,
      look: unasked,
      approve: unasked
    },
    ...{
      deactivate: unasked,
      catchUp: unasked,
      agents: () => [],
      isOpen: () => true,
      watch: () => ({ dispose: () => {} })
    },
    ...{
      followRuns: refuse,
      followTriggers: refuse,
      followStack: refuse,
      readRuns: unasked,
      judge: unasked,
      readOlder: unasked,
      readTriggers: unasked
    }
  })
})

/** Der Dienst `board` über diesen Dateien, für einen Auflöser mit weiteren Diensten. */
export const boardService = (files: EnvironmentFiles) => ({ create: () => ({ for: boardOver(files) }) })

/** Was ein Test statt der leeren Dienste einsetzt. */
export type ServicesOfTest = Partial<ServiceDefinitions<KernelServices>>

/** Der echte Auflöser über diesen Diensten; ohne `open` ist keine Umgebung offen, ein Dienst lebt dann so lange wie der Aufruf. */
export const servicesOf = (
  given: ServicesOfTest,
  open: () => readonly AbsolutePath[] = () => [],
  pathPlatform: PathPlatform = 'posix'
): EnvironmentServices & { environmentClosed(): void; dispose(): void } =>
  createEnvironmentServices<KernelServices>({
    services: {
      board: { create: () => ({ for: noBoard }) },
      boardDecisions: { create: () => ({ for: () => noDecisions }) },
      boardFeatures: { create: () => ({ for: () => noFeatures }) },
      boardFeed: { create: () => ({ for: () => noFeed }) },
      boardLookup: { create: () => ({ for: () => noLookup }) },
      boardSettings: { create: () => ({ for: () => noSettings }) },
      fileSearch: { create: () => ({ for: () => ({ start: refuse }) }) },
      textSearch: { create: () => ({ for: () => ({ start: refuse }) }) },
      markdownIndex: { create: () => ({ for: () => ({ suggestions: unasked, links: unasked }) }) },
      fileWatching: { create: () => ({ for: () => ({ folder: refuse, file: refuse }) }) },
      projectKit: { create: () => ({ for: () => noKit }) },
      projectMap: { create: () => ({ for: () => noMap }) },
      reviewReading: { create: () => ({ for: () => noReview }) },
      reviewWriting: { create: () => ({ for: () => noReviewWriting }) },
      images: { create: () => ({ for: () => ({ find: unasked, read: unasked }) }) },
      requirementsImport: { create: () => ({ for: () => noImport }) },
      quickAcceptance: { create: () => ({ for: () => noQuick }) },
      workflowAssistant: { create: () => ({ for: () => ({ ask: unasked }) }) },
      workflowReading: { create: () => ({ for: () => noWorkflows }) },
      workflowWriting: { create: () => ({ for: () => noWorkflowWriting }) },
      workflowRuns: { create: noWorkflowRuns },
      ...given
    },
    openEnvironments: open,
    extensionOn: () => false,
    pathPlatform,
    log: { error: () => {} }
  })

/** Nur das Board, wie dieser Test es stellt. */
export const servicesWith = (board: AgentBoard, pathPlatform?: PathPlatform): EnvironmentServices =>
  servicesOf({ board: { create: () => ({ for: board }) } }, undefined, pathPlatform)

/** Die Dienste des Boards und die Workflows über diesen Teilen; die Projektkarte kennt darin nur Board, Ideen und Pläne. */
export const boardServicesOver = (
  parts: ReturnType<typeof boardParts> &
    Partial<Pick<ProjectMapParts, 'sources'>> & {
      review?: ReviewSources
      /** Womit der Assistent der Workflows ein Modell fragt; ohne ist er `unavailable`. */
      assistant?: AssistantRuntime
      /** Die Warteschlange je Projekt, wenn der Test sie teilt. */
      projectWrites?: Serially
      /** Was ein Import liest; ohne ist jede Quelle leer. */
      markdownSource?: MarkdownSource
      /** Die Uhr der Rücknahmen, sonst die des Systems. */
      clock?: Parameters<typeof createQuickAcceptances>[1]
    }
): ServicesOfTest => ({
  board: { create: () => ({ for: createAgentBoard(parts) }) },
  boardDecisions: {
    create: (environment) => ({
      for: createBoardDecisions({ ...parts, reviewSources: () => parts.review }, environment)
    })
  },
  boardFeatures: { create: (environment) => ({ for: createBoardFeatures(parts, environment) }) },
  boardFeed: { create: createBoardFeeds(parts) },
  boardLookup: { create: createBoardLookups(parts) },
  boardSettings: { create: createBoardSettings(parts) },
  projectMap: { create: createProjectMaps(mapParts(parts)) },
  reviewReading: { create: createReviewReadings({ ...parts, reviewSources: () => parts.review }) },
  reviewWriting: {
    create: (environment) => ({
      for: createReviewWriting({ ...parts, reviewSources: () => parts.review }, environment)
    })
  },
  quickAcceptance: { create: createQuickAcceptances(parts, parts.clock) },
  requirementsImport: {
    create: createRequirementsImports({
      ...parts,
      markdownSource: parts.markdownSource ?? memoryMarkdownSource({}),
      importPlanner: memoryImportPlanner(),
      worktreesOf: async () => []
    })
  },
  images: { create: (environment) => ({ for: createTicketImages(parts, environment) }) },
  workflowAssistant: {
    create: createWorkflowAssistants({
      files: parts.files,
      runtime: () => parts.assistant,
      hasAgent: async () => false
    })
  },
  workflowReading: { create: createWorkflowReadings(parts) },
  workflowWriting: {
    create: createWorkflowWritings({
      files: parts.files,
      projectWrites: parts.projectWrites ?? createSerially(),
      hasAgent: async () => false
    })
  }
})

const silent = () => ({ dispose: () => {} })

/** Die Projektkarte ohne Sessions, Worktrees und Pull Requests. */
export const mapParts = (
  parts: ReturnType<typeof boardParts> & Partial<Pick<ProjectMapParts, 'sources'>>
): ProjectMapParts => ({
  sources: () => ({
    list: { environmentList: async () => ({ revision: 1, sessions: [] }), onListed: silent },
    nativeSessions: { overview: { list: () => ({ revision: 1, sessions: [] }), onChanged: silent } as never },
    git: fakeGit({}),
    autopilot: { stateOf: () => ({ runs: [] }) }
  }),
  pullRequestsOn: () => false,
  since: async () => ({ events: [], more: false }),
  ...parts
})

/** Die Dienste je Umgebung über diesen Dateien. */
export const servicesOver = (files: EnvironmentFiles): EnvironmentServices =>
  servicesOf({ ...boardServicesOver(boardParts(files)), projectKit: kitService(files) })

const noBoard: AgentBoard = () => ({ read: unasked, config: unasked, create: unasked, update: unasked })

/** Die Dienste, wo ein Test keinen fragt. */
export const noServices: EnvironmentServices = servicesOf({})

/** Nur die Bilder der Tickets, über dem Board eines Tests mit seinen Worktrees (workflow-board/74). */
export const ticketImagesOver = (
  files: EnvironmentFiles,
  state: Pick<BoardState, 'worktreesOf'>
): EnvironmentServices =>
  servicesOf({
    images: { create: (environment) => ({ for: createTicketImages({ board: { state }, files }, environment) }) }
  })
