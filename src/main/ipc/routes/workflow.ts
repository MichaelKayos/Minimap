/** Anfragen des Bereichs Workflow-Board. */
import { workflow } from '../../../shared/contract/workflow'
import { processLanguage } from '../../../shared/i18n/current'
import { normalizeConfig } from '../../../shared/workflow/config'
import { publish } from '../../page/publish'
import type { Logger } from '../../ports/logger'
import type { AppData } from '../../ports/app-data'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppFiles } from '../../host/app-files'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { FileWatcher } from '../../ports/file-watcher'
import type { Page } from '../../ports/page'
import type { WorkflowConfigState } from '../../../shared/workflow/model'
import { LOCAL_TEMPLATES_FOLDER, type TemplateFileOrigin } from '../../../shared/workflow/templates'
import { saveWorkflowConfig, storedWorkflowEntry, workflowDefaults } from '../../workflow/config-store'
import { readTicketImage } from '../../workflow/images'
import { resolveRoot } from '../../workflow/read'
import { workflowConfigState, writeRepoConfig } from '../../workflow/repo-config'
import { forgetLink, pendingLinks, rememberLink } from '../../../shared/workflow/pending-links'
import type { BacklogSections } from '../../workflow/backlog-sections'
import type { BoardPreferencesStore } from '../../workflow/preferences'
import { builtinTemplates } from '../../../shared/workflow/builtin-templates'
import {
  deleteTemplate,
  planBuiltinTemplates,
  readTemplateLists,
  seedBuiltinTemplates,
  type TemplateStore,
  writeTemplate
} from '../../workflow/templates'
import { onRepoConfigChange, onTemplatesChange, refreshWorkflow, showWorkflow } from '../../workflow/watch'
import { assignEpic, editFeature } from '../../workflow/write-spec'
import { checkReference } from '../../workflow/write-queue'
import { createFeature } from '../../workflow/write-feature'
import { setFeatureSunset } from '../../workflow/write-sunset'
import { createTicket, updateTicket } from '../../workflow/write-ticket'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import type { ScopeOf } from '../../page/window-scope'
import { disposeAll } from '../../lifecycle/dispose-all'
import { environmentPathIn } from './window'

/** Was die Routen des Boards brauchen. Kommt aus dem Zusammenbau (`app/compose.ts`). */
export interface WorkflowParts {
  files: EnvironmentFiles
  /** Der Wächter der App (Port `FileWatcher`). */
  watcher: FileWatcher
  appData: AppData
  appFiles: Pick<AppFiles, 'file'>
  registry: Pick<WindowRegistry, 'environmentOf' | 'environmentPages'>
  backlog: BacklogSections
  preferences: BoardPreferencesStore
  scopeOf: ScopeOf
  log: Logger
}

/** Was die Zuhörer des Boards brauchen (`followWorkflow`). */
type FollowParts = Pick<WorkflowParts, 'files' | 'watcher' | 'appData' | 'appFiles' | 'scopeOf' | 'log'>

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
  showWorkflow(parts.files, environmentPath, state.config.root, contents, parts.scopeOf, parts.log, parts.watcher)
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
      onRepoConfigChange((environmentPath, contents) => {
        void stateOf(parts, environmentPath)
          .then((state) => publishConfigTo(parts, contents, environmentPath, state))
          .catch((error: unknown) => parts.log.error('Konfiguration des Boards lesen', error))
      }),
      // Vorlagen von außen geändert: Das Fenster, dessen Wächter es sah, liest neu.
      onTemplatesChange(localTemplatesFolder(parts), (environmentPath, contents) => {
        void publishTemplatesTo(parts, contents, environmentPath).catch((error: unknown) =>
          parts.log.error('Vorlagen lesen', error)
        )
      })
    ],
    parts.log
  )
}

export function routeWorkflow(router: AppRouter, parts: WorkflowParts): Disposable {
  const { files, appData, registry, backlog, preferences } = parts
  const environmentPathOf = environmentPathIn(registry)
  return disposeAll(
    [
      router.handle(workflow.show, async (_input, sender) => {
        const environment = registry.environmentOf(sender)
        if (environment)
          showWorkflow(
            files,
            environment.path,
            (await configOf(parts, environment.path)).root,
            sender,
            parts.scopeOf,
            parts.log,
            parts.watcher
          )
      }),
      router.handle(workflow.config, (_input, sender) => stateOf(parts, environmentPathOf(sender))),
      router.handle(workflow.preferences, () => preferences.boardPreferences()),
      router.on(workflow.setPreferences, (change) => preferences.setBoardPreferences(change)),
      router.handle(workflow.backlogCollapsed, () => backlog.backlogCollapsed()),
      router.on(workflow.setBacklogCollapsed, ({ environment, sections }) =>
        backlog.setBacklogCollapsed(environment, sections)
      ),
      router.handle(workflow.checkRoot, async (root, sender) => {
        const resolved = await resolveRoot(files, environmentPathOf(sender), root)
        return 'problem' in resolved ? resolved.problem : null
      }),
      router.handle(workflow.saveConfig, async ({ config: input, hash }, sender) => {
        const environmentPath = environmentPathOf(sender)
        const language = processLanguage()
        const wanted = normalizeConfig(input, workflowDefaults(language))
        // Ein unbrauchbarer Pfad fällt beim Prüfen auf die Vorgabe zurück; das hier meldet ihn.
        const resolved = await resolveRoot(files, environmentPath, input.root)
        // Ein Ordner, den es noch nicht gibt, ist erlaubt: „Neues Feature“ legt ihn an. Nur nicht hinter einem Verweis nach draußen.
        const problem =
          'problem' in resolved &&
          resolved.problem === 'missing' &&
          (await checkReference(files, environmentPath, input.root)) === undefined
            ? ('outside' as const)
            : 'problem' in resolved && resolved.problem !== 'missing'
              ? resolved.problem
              : undefined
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
      }),
      router.handle(workflow.storeConfigInRepo, async (_input, sender) => {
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
      }),
      router.handle(workflow.ticketImage, ({ ticket, src }, sender) =>
        readTicketImage(files, environmentPathOf(sender), ticket, src)
      ),
      router.handle(workflow.update, async ({ path, hash, change }, sender) => {
        const environmentPath = environmentPathOf(sender)
        const result = await updateTicket(
          files,
          environmentPath,
          await configOf(parts, environmentPath),
          path,
          hash,
          change,
          processLanguage()
        )
        refreshWorkflow(sender, parts.scopeOf)
        return result
      }),
      router.handle(workflow.createTicket, async (input, sender) => {
        const environmentPath = environmentPathOf(sender)
        const result = await createTicket(
          files,
          environmentPath,
          await configOf(parts, environmentPath),
          input,
          processLanguage()
        )
        refreshWorkflow(sender, parts.scopeOf)
        return result
      }),
      router.handle(workflow.createFeature, async (input, sender) => {
        const environmentPath = environmentPathOf(sender)
        const config = await configOf(parts, environmentPath)
        const result = await createFeature(files, environmentPath, config, input, processLanguage())
        // Ein eben angelegter Basisordner braucht einen Wächter.
        showWorkflow(files, environmentPath, config.root, sender, parts.scopeOf, parts.log, parts.watcher)
        refreshWorkflow(sender, parts.scopeOf)
        return result
      }),
      router.handle(workflow.editFeature, async (input, sender) => {
        const environmentPath = environmentPathOf(sender)
        const result = await editFeature(
          files,
          environmentPath,
          await configOf(parts, environmentPath),
          input,
          processLanguage()
        )
        refreshWorkflow(sender, parts.scopeOf)
        return result
      }),
      router.handle(workflow.assignEpic, async (input, sender) => {
        const environmentPath = environmentPathOf(sender)
        const result = await assignEpic(
          files,
          environmentPath,
          await configOf(parts, environmentPath),
          input,
          processLanguage()
        )
        refreshWorkflow(sender, parts.scopeOf)
        return result
      }),
      router.handle(workflow.sunsetFeature, async (input, sender) => {
        const environmentPath = environmentPathOf(sender)
        const result = await setFeatureSunset(
          files,
          environmentPath,
          await configOf(parts, environmentPath),
          input,
          processLanguage()
        )
        refreshWorkflow(sender, parts.scopeOf)
        return result
      }),
      router.handle(workflow.templates, (_input, sender) =>
        readTemplateLists(files, environmentPathOf(sender), localTemplatesFolder(parts))
      ),
      router.handle(workflow.saveTemplate, async ({ origin, id, template, hash }, sender) => {
        const environmentPath = environmentPathOf(sender)
        const result = await writeTemplate(files, templateStore(parts, origin, environmentPath), id, template, hash)
        if (result.kind === 'saved') publishTemplates(parts, origin, environmentPath)
        return result
      }),
      router.handle(workflow.planTemplates, async ({ origin }, sender) => {
        const environmentPath = environmentPathOf(sender)
        return planBuiltinTemplates(
          files,
          templateStore(parts, origin, environmentPath),
          await seedSet(parts, environmentPath)
        )
      }),
      router.handle(workflow.seedTemplates, async ({ origin }, sender) => {
        const environmentPath = environmentPathOf(sender)
        const result = await seedBuiltinTemplates(
          files,
          templateStore(parts, origin, environmentPath),
          await seedSet(parts, environmentPath)
        )
        if (result.some(({ action }) => action === 'create')) publishTemplates(parts, origin, environmentPath)
        return result
      }),
      router.handle(workflow.deleteTemplate, async ({ origin, id, hash }, sender) => {
        const environmentPath = environmentPathOf(sender)
        const result = await deleteTemplate(files, templateStore(parts, origin, environmentPath), id, hash)
        if (result.kind === 'deleted') publishTemplates(parts, origin, environmentPath)
        return result
      }),
      router.handle(workflow.pendingLinks, (_input, sender) => pendingLinks(environmentPathOf(sender))),
      router.on(workflow.rememberLink, (link, sender) =>
        publishLinks(parts, environmentPathOf(sender), rememberLink(environmentPathOf(sender), link))
      ),
      router.on(workflow.forgetLink, ({ sessionId }, sender) =>
        publishLinks(parts, environmentPathOf(sender), forgetLink(environmentPathOf(sender), sessionId))
      ),
      router.handle(workflow.existing, async (paths, sender) => {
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
      })
    ],
    parts.log
  )
}
