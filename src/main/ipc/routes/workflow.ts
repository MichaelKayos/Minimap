/** Anfragen des Bereichs Workflow-Board. */
import { join } from 'node:path'
import { workflow } from '../../../shared/contract/workflow'
import { processLanguage } from '../../../shared/i18n/current'
import { normalizeConfig } from '../../../shared/workflow/config'
import { publish } from '../../page/publish'
import type { Logger } from '../../ports/logger'
import type { AppData } from '../../ports/app-data'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppFiles } from '../../host'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { ShellHost } from '../../ports/host-shell'
import type { Page } from '../../ports/page'
import type { RootProblem, WorkflowConfigState } from '../../../shared/workflow/model'
import { LOCAL_TEMPLATES_FOLDER, type TemplateFileOrigin } from '../../../shared/workflow/templates'
import {
  saveWorkflowConfig,
  storedWorkflowEntry,
  workflowDefaults,
  readTicketImage,
  ticketImageToOpen,
  resolveRoot,
  workflowConfigState,
  writeRepoConfig,
  type Board,
  type BacklogSections,
  type BoardPreferencesStore,
  deleteTemplate,
  planBuiltinTemplates,
  readTemplateLists,
  seedBuiltinTemplates,
  type TemplateStore,
  writeTemplate,
  assignEpic,
  editFeature,
  checkReference,
  createFeature,
  setFeatureSunset,
  createTicket,
  updateTicket,
  copyOfTicket
} from '../../workflow'
import { forgetLink, pendingLinks, rememberLink } from '../../../shared/workflow/pending-links'
import { builtinTemplates } from '../../../shared/workflow/builtin-templates'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import type { ScopeOf } from '../../page/window-scope'
import { disposeAll } from '../../lifecycle'
import { environmentPathIn } from './window'

/** Was die Routen des Boards brauchen. Kommt aus dem Zusammenbau (`app/compose.ts`). */
export interface WorkflowParts {
  files: EnvironmentFiles
  /** Das Board: Gedächtnis des Lesens, Warteschlange und Wächter der Fenster (technik/170). */
  board: Board
  appData: AppData
  appFiles: Pick<AppFiles, 'file'>
  registry: Pick<WindowRegistry, 'environmentOf' | 'environmentPages'>
  backlog: BacklogSections
  preferences: BoardPreferencesStore
  /** „Datei öffnen“ eines Tickets aus einem Worktree (worktree-management/12). */
  shell: Pick<ShellHost, 'openPath'>
  scopeOf: ScopeOf
  log: Logger
}

/** Was die Zuhörer des Boards brauchen (`followWorkflow`). */
type FollowParts = Pick<WorkflowParts, 'files' | 'board' | 'appData' | 'appFiles' | 'scopeOf' | 'log'>

/** Die lokalen Session-Vorlagen: neben der lokalen Workflow-Konfiguration (session-templates/03). */
const localTemplatesFolder = (parts: FollowParts): string => parts.appFiles.file(LOCAL_TEMPLATES_FOLDER)

const templateStore = (parts: WorkflowParts, origin: TemplateFileOrigin, environmentPath: string): TemplateStore =>
  origin === 'repo' ? { origin, environmentPath } : { origin, folder: localTemplatesFolder(parts) }

/**
 * Der Satz, der als Dateien angelegt wird: der eingebaute in der Sprache der
 * App, mit den Texten aus `prompt`, `featurePrompt` und `boardPrompt`, auch
 * wenn es schon andere Datei-Vorlagen gibt (sonst gingen eigene Prompts verloren).
 */
async function seedSet(parts: WorkflowParts, environmentPath: string): Promise<ReturnType<typeof builtinTemplates>> {
  return builtinTemplates(processLanguage(), await configOf(parts, environmentPath))
}

/** Liest die Vorlagen für ein Fenster und schickt sie ihm. */
async function publishTemplatesTo(parts: FollowParts, contents: Page, environmentPath: string): Promise<void> {
  const lists = await readTemplateLists(parts.files, environmentPath, localTemplatesFolder(parts))
  publish(contents, workflow.templatesChanged, lists)
}

/**
 * Nach einem eigenen Schreiben: Lokale Vorlagen gelten in allen Fenstern,
 * die aus dem Repository nur in den Fenstern dieser Umgebung.
 */
function publishTemplates(parts: WorkflowParts, origin: TemplateFileOrigin, environmentPath: string): void {
  for (const { environment, page: contents } of parts.registry.environmentPages()) {
    if (origin === 'local' || environment.path === environmentPath) {
      void publishTemplatesTo(parts, contents, environment.path).catch((error: unknown) =>
        parts.log.error('Vorlagen lesen', error)
      )
    }
  }
}

/**
 * Gibt es Datei-Vorlagen (Repo oder lokal)? Ab dann sind `prompt`,
 * `featurePrompt` und `boardPrompt` keine Quelle mehr und kommen nicht mehr in
 * `.minimap/workflow.json` (session-templates/04).
 */
async function hasFileTemplates(parts: WorkflowParts, environmentPath: string): Promise<boolean> {
  const lists = await readTemplateLists(parts.files, environmentPath, localTemplatesFolder(parts))
  return lists.repo.length + lists.local.length > 0
}

/** Die Konfiguration der Umgebung und woher sie kommt: `.minimap/workflow.json` oder die lokale (workflow-board/41). */
const stateOf = (parts: FollowParts, environmentPath: string): Promise<WorkflowConfigState> =>
  workflowConfigState(parts.appData, parts.files, environmentPath, processLanguage())

const configOf = async (parts: WorkflowParts, environmentPath: string): Promise<WorkflowConfigState['config']> =>
  (await stateOf(parts, environmentPath)).config

/** Alle Fenster der Umgebung bekommen den neuen Stand und lesen vom Basisordner darin. */
function publishConfig(parts: WorkflowParts, environmentPath: string, state: WorkflowConfigState): void {
  for (const { environment, page: contents } of parts.registry.environmentPages()) {
    if (environment.path !== environmentPath) continue
    publishConfigTo(parts, contents, environmentPath, state)
  }
}

function publishConfigTo(
  parts: FollowParts,
  contents: Page,
  environmentPath: string,
  state: WorkflowConfigState
): void {
  if (contents.isDestroyed()) return
  publish(contents, workflow.configChanged, state)
  parts.board.watch.showWorkflow(environmentPath, state.config.root, contents)
}

/** Alle Fenster der Umgebung erfahren die gescheiterten Verknüpfungen. */
function publishLinks(parts: WorkflowParts, environmentPath: string, links: ReturnType<typeof pendingLinks>): void {
  for (const { environment, page: contents } of parts.registry.environmentPages()) {
    if (environment.path === environmentPath) publish(contents, workflow.pendingLinksChanged, links)
  }
}

/**
 * Was von außen am Board geschieht, erfahren die Fenster: Die Zuhörer entstehen
 * im Zusammenbau (`app/compose.ts`, mit `own()`) und werden mit der App frei.
 */
export function followWorkflow(parts: FollowParts): Disposable {
  return disposeAll(
    [
      // `.minimap/workflow.json` hat sich geändert, auch durch git oder einen Editor: Das Fenster bekommt den neuen Stand.
      parts.board.watch.onRepoConfigChange((environmentPath, contents) => {
        void stateOf(parts, environmentPath)
          .then((state) => publishConfigTo(parts, contents, environmentPath, state))
          .catch((error: unknown) => parts.log.error('Konfiguration des Boards lesen', error))
      }),
      // Vorlagen von außen geändert: Das Fenster, dessen Wächter es sah, liest neu.
      parts.board.watch.onTemplatesChange(localTemplatesFolder(parts), (environmentPath, contents) => {
        void publishTemplatesTo(parts, contents, environmentPath).catch((error: unknown) =>
          parts.log.error('Vorlagen lesen', error)
        )
      })
    ],
    parts.log
  )
}

/**
 * Was am Ordner der Tickets nicht geht, wenn man ihn speichern will. Ein unbrauchbarer Pfad fällt beim
 * Prüfen auf die Vorgabe zurück; das hier meldet ihn. Ein Ordner, den es noch nicht gibt, ist erlaubt:
 * „Neues Feature“ legt ihn an. Nur nicht hinter einem Verweis nach draußen.
 */
async function rootProblem(
  files: EnvironmentFiles,
  environmentPath: string,
  root: string
): Promise<RootProblem | undefined> {
  const resolved = await resolveRoot(files, environmentPath, root)
  if (!('problem' in resolved)) return undefined
  if (resolved.problem !== 'missing') return resolved.problem
  return (await checkReference(files, environmentPath, root)) === undefined ? 'outside' : undefined
}

export function routeWorkflow(router: AppRouter, parts: WorkflowParts): Disposable {
  const { files, appData, registry, backlog, preferences } = parts
  const environmentPathOf = environmentPathIn(registry)
  return router.area(workflow, {
    show: async (_input, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment)
        parts.board.watch.showWorkflow(environment.path, (await configOf(parts, environment.path)).root, sender)
    },
    config: (_input, sender) => stateOf(parts, environmentPathOf(sender)),
    preferences: () => preferences.boardPreferences(),
    setPreferences: (change) => preferences.setBoardPreferences(change),
    backlogCollapsed: () => backlog.backlogCollapsed(),
    setBacklogCollapsed: ({ environment, sections }) => backlog.setBacklogCollapsed(environment, sections),
    checkRoot: async (root, sender) => {
      const resolved = await resolveRoot(files, environmentPathOf(sender), root)
      return 'problem' in resolved ? resolved.problem : null
    },
    saveConfig: async ({ config: input, hash }, sender) => {
      const environmentPath = environmentPathOf(sender)
      const language = processLanguage()
      const wanted = normalizeConfig(input, workflowDefaults(language))
      const problem = await rootProblem(files, environmentPath, input.root)
      if (problem) return { kind: 'invalid' as const, problem }
      const before = await stateOf(parts, environmentPath)
      // Der Dialog hat einen anderen Stand bearbeitet: Die Datei im Repository ist entstanden, verschwunden oder geändert.
      if (before.hash !== hash) {
        publishConfig(parts, environmentPath, before)
        return { kind: 'changed' as const, state: before }
      }
      if (before.source === 'repo') {
        const written = await writeRepoConfig(
          files,
          environmentPath,
          wanted,
          before.hash ?? '',
          !(await hasFileTemplates(parts, environmentPath))
        )
        const after = await stateOf(parts, environmentPath)
        if (written.kind === 'failed') return written
        if (written.kind !== 'saved') {
          publishConfig(parts, environmentPath, after)
          return { kind: 'changed' as const, state: after }
        }
        publishConfig(parts, environmentPath, after)
        return { kind: 'saved' as const, state: after }
      }
      saveWorkflowConfig(appData, environmentPath, wanted, language)
      const after = await stateOf(parts, environmentPath)
      // Alle Fenster dieser Umgebung lesen vom neuen Ordner.
      publishConfig(parts, environmentPath, after)
      return { kind: 'saved' as const, state: after }
    },
    storeConfigInRepo: async (_input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const before = await stateOf(parts, environmentPath)
      if (before.source === 'repo') return { kind: 'exists' as const, state: before }
      const carried = before.source === 'local' ? storedWorkflowEntry(appData, environmentPath) : undefined
      const written = await writeRepoConfig(
        files,
        environmentPath,
        before.config,
        null,
        !(await hasFileTemplates(parts, environmentPath)),
        carried
      )
      const after = await stateOf(parts, environmentPath)
      if (written.kind === 'refused') return { kind: 'refused' as const }
      if (written.kind === 'failed') return written
      publishConfig(parts, environmentPath, after)
      return written.kind === 'saved'
        ? { kind: 'saved' as const, state: after }
        : { kind: 'exists' as const, state: after }
    },
    // Gilt die Fassung aus einem Worktree, liegen ihre Bilder dort (worktree-management/12).
    ticketImage: async ({ ticket, src }, sender) => {
      const environmentPath = environmentPathOf(sender)
      const copy = await copyOfTicket(parts.board.state, files, environmentPath, ticket)
      return readTicketImage(files, copy ?? environmentPath, ticket, src)
    },
    // Nur die Datei der geltenden Fassung, aus dem Ordner, den der Hauptprozess bestimmt.
    openTicketFile: async ({ path }, sender) => {
      const copy = await copyOfTicket(parts.board.state, files, environmentPathOf(sender), path)
      if (copy === undefined) return { kind: 'main' as const }
      const opened = await parts.shell.openPath(join(copy, ...path.split('/')))
      return { kind: opened === null ? ('opened' as const) : ('failed' as const) }
    },
    // Ein Bild der Fassung im Worktree: Welche Datei, bestimmt der Hauptprozess, nie die Seite.
    openTicketImage: async ({ ticket, src }, sender) => {
      const copy = await copyOfTicket(parts.board.state, files, environmentPathOf(sender), ticket)
      if (copy === undefined) return { kind: 'main' as const }
      const target = await ticketImageToOpen(files, copy, ticket, src)
      if (target === undefined) return { kind: 'failed' as const }
      return { kind: (await parts.shell.openPath(target)) === null ? ('opened' as const) : ('failed' as const) }
    },
    update: async ({ path, hash, change }, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await updateTicket(
        parts.board.state,
        files,
        environmentPath,
        await configOf(parts, environmentPath),
        path,
        hash,
        change,
        processLanguage()
      )
      parts.board.watch.refreshWorkflow(sender)
      return result
    },
    createTicket: async (input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await createTicket(
        parts.board.state,
        files,
        environmentPath,
        await configOf(parts, environmentPath),
        input,
        processLanguage()
      )
      parts.board.watch.refreshWorkflow(sender)
      return result
    },
    createFeature: async (input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const config = await configOf(parts, environmentPath)
      const result = await createFeature(parts.board.state, files, environmentPath, config, input, processLanguage())
      // Ein eben angelegter Basisordner braucht einen Wächter.
      parts.board.watch.showWorkflow(environmentPath, config.root, sender)
      parts.board.watch.refreshWorkflow(sender)
      return result
    },
    editFeature: async (input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await editFeature(
        parts.board.state,
        files,
        environmentPath,
        await configOf(parts, environmentPath),
        input,
        processLanguage()
      )
      parts.board.watch.refreshWorkflow(sender)
      return result
    },
    assignEpic: async (input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await assignEpic(
        parts.board.state,
        files,
        environmentPath,
        await configOf(parts, environmentPath),
        input,
        processLanguage()
      )
      parts.board.watch.refreshWorkflow(sender)
      return result
    },
    sunsetFeature: async (input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await setFeatureSunset(
        parts.board.state,
        files,
        environmentPath,
        await configOf(parts, environmentPath),
        input,
        processLanguage()
      )
      parts.board.watch.refreshWorkflow(sender)
      return result
    },
    templates: (_input, sender) => readTemplateLists(files, environmentPathOf(sender), localTemplatesFolder(parts)),
    saveTemplate: async ({ origin, id, template, hash }, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await writeTemplate(files, templateStore(parts, origin, environmentPath), id, template, hash)
      if (result.kind === 'saved') publishTemplates(parts, origin, environmentPath)
      return result
    },
    planTemplates: async ({ origin }, sender) => {
      const environmentPath = environmentPathOf(sender)
      return planBuiltinTemplates(
        files,
        templateStore(parts, origin, environmentPath),
        await seedSet(parts, environmentPath)
      )
    },
    seedTemplates: async ({ origin }, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await seedBuiltinTemplates(
        files,
        templateStore(parts, origin, environmentPath),
        await seedSet(parts, environmentPath)
      )
      if (result.some(({ action }) => action === 'create')) publishTemplates(parts, origin, environmentPath)
      return result
    },
    deleteTemplate: async ({ origin, id, hash }, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await deleteTemplate(files, templateStore(parts, origin, environmentPath), id, hash)
      if (result.kind === 'deleted') publishTemplates(parts, origin, environmentPath)
      return result
    },
    pendingLinks: (_input, sender) => pendingLinks(environmentPathOf(sender)),
    rememberLink: (link, sender) =>
      publishLinks(parts, environmentPathOf(sender), rememberLink(environmentPathOf(sender), link)),
    forgetLink: ({ sessionId }, sender) =>
      publishLinks(parts, environmentPathOf(sender), forgetLink(environmentPathOf(sender), sessionId)),
    existing: async (paths, sender) => {
      const environmentPath = environmentPathOf(sender)
      const entries = await Promise.all(
        paths.map(async (path) => {
          const inside = await checkReference(files, environmentPath, path)
          // Es gibt ihn in der Umgebung, auch über einen Verweis nach innen; die Umgebung selbst zählt nicht.
          const found = inside === undefined || inside === '' ? undefined : await files.kind(environmentPath, inside)
          return [path, typeof found === 'string'] as const
        })
      )
      return Object.fromEntries(entries)
    }
  })
}
