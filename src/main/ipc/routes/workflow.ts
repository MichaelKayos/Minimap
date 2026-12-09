/** Anfragen des Bereichs Workflow-Board. */
import { workflow } from '../../../shared/contract/workflow'
import { processLanguage } from '../../../shared/i18n/current'
import { normalizeConfig } from '../../../shared/workflow/config'
import { appData } from '../../app-data'
import { appFile } from '../../app-files'
import { publish } from '../publish'
import { windowRegistry } from '../../window-registry'
import { resolveEntry } from '../../explorer/entries'
import type { Page } from '../../ports/page'
import type { WorkflowConfigState } from '../../../shared/workflow/model'
import { LOCAL_TEMPLATES_FOLDER, type TemplateFileOrigin } from '../../../shared/workflow/templates'
import { saveWorkflowConfig, storedWorkflowEntry, workflowDefaults } from '../../workflow/config-store'
import { readTicketImage } from '../../workflow/images'
import { resolveRoot } from '../../workflow/read'
import { workflowConfigState, writeRepoConfig } from '../../workflow/repo-config'
import { forgetLink, pendingLinks, rememberLink } from '../../../shared/workflow/pending-links'
import { backlogCollapsed, setBacklogCollapsed } from '../../workflow/backlog-sections'
import { boardPreferences, setBoardPreferences } from '../../workflow/preferences'
import { builtinTemplates } from '../../../shared/workflow/builtin-templates'
import { deleteTemplate, planBuiltinTemplates, readTemplateLists, seedBuiltinTemplates, type TemplateStore, writeTemplate } from '../../workflow/templates'
import { onRepoConfigChange, onTemplatesChange, refreshWorkflow, showWorkflow } from '../../workflow/watch'
import { assignEpic, checkReference, createFeature, createTicket, editFeature, setFeatureSunset, updateTicket } from '../../workflow/write'
import type { AppRouter } from '../sender'
import type { Disposable } from '../window-scope'
import { logError } from '../../logger'
import { disposeAll } from './dispose-all'
import { environmentPathOf } from './window'

/** Die lokalen Session-Vorlagen: neben der lokalen Workflow-Konfiguration (session-templates/03). */
const localTemplatesFolder = (): string => appFile(LOCAL_TEMPLATES_FOLDER)

const templateStore = (origin: TemplateFileOrigin, environmentPath: string): TemplateStore =>
  origin === 'repo' ? { origin, environmentPath } : { origin, folder: localTemplatesFolder() }

/**
 * Der Satz, der als Dateien angelegt wird: der eingebaute in der Sprache der
 * App, mit den Texten aus `prompt`, `featurePrompt` und `boardPrompt`, auch
 * wenn es schon andere Datei-Vorlagen gibt (sonst gingen eigene Prompts verloren).
 */
async function seedSet(environmentPath: string): Promise<ReturnType<typeof builtinTemplates>> {
  return builtinTemplates(processLanguage(), await configOf(environmentPath))
}

/** Liest die Vorlagen für ein Fenster und schickt sie ihm. */
async function publishTemplatesTo(contents: Page, environmentPath: string): Promise<void> {
  const lists = await readTemplateLists(environmentPath, localTemplatesFolder())
  if (!contents.isDestroyed()) publish(contents, workflow.templatesChanged, lists)
}

/**
 * Nach einem eigenen Schreiben: Lokale Vorlagen gelten in allen Fenstern,
 * die aus dem Repository nur in den Fenstern dieser Umgebung.
 */
function publishTemplates(origin: TemplateFileOrigin, environmentPath: string): void {
  for (const { environment, page: contents } of windowRegistry().environmentPages()) {
    if (origin === 'local' || environment.path === environmentPath) {
      void publishTemplatesTo(contents, environment.path).catch((error: unknown) => logError('Vorlagen lesen', error))
    }
  }
}

/**
 * Gibt es Datei-Vorlagen (Repo oder lokal)? Ab dann sind `prompt`,
 * `featurePrompt` und `boardPrompt` keine Quelle mehr und kommen nicht mehr in
 * `.minimap/workflow.json` (session-templates/04).
 */
async function hasFileTemplates(environmentPath: string): Promise<boolean> {
  const lists = await readTemplateLists(environmentPath, localTemplatesFolder())
  return lists.repo.length + lists.local.length > 0
}

/** Die Konfiguration der Umgebung und woher sie kommt: `.minimap/workflow.json` oder die lokale (workflow-board/41). */
const stateOf = (environmentPath: string): Promise<WorkflowConfigState> =>
  workflowConfigState(appData(), environmentPath, processLanguage())

const configOf = async (environmentPath: string): Promise<WorkflowConfigState['config']> => (await stateOf(environmentPath)).config

/** Alle Fenster der Umgebung bekommen den neuen Stand und lesen vom Basisordner darin. */
function publishConfig(environmentPath: string, state: WorkflowConfigState): void {
  for (const { environment, page: contents } of windowRegistry().environmentPages()) {
    if (environment.path !== environmentPath) continue
    publishConfigTo(contents, environmentPath, state)
  }
}

function publishConfigTo(contents: Page, environmentPath: string, state: WorkflowConfigState): void {
  if (contents.isDestroyed()) return
  publish(contents, workflow.configChanged, state)
  showWorkflow(environmentPath, state.config.root, contents)
}

/** Alle Fenster der Umgebung erfahren die gescheiterten Verknüpfungen. */
function publishLinks(environmentPath: string, links: ReturnType<typeof pendingLinks>): void {
  for (const { environment, page: contents } of windowRegistry().environmentPages()) {
    if (environment.path === environmentPath) publish(contents, workflow.pendingLinksChanged, links)
  }
}

export function routeWorkflow(router: AppRouter): Disposable {
  // `.minimap/workflow.json` hat sich geändert, auch durch git oder einen Editor: Das Fenster bekommt den neuen Stand.
  onRepoConfigChange((environmentPath, contents) => {
    void stateOf(environmentPath).then((state) => publishConfigTo(contents, environmentPath, state))
  })
  // Vorlagen von außen geändert: Das Fenster, dessen Wächter es sah, liest neu.
  onTemplatesChange(localTemplatesFolder(), (environmentPath, contents) => {
    void publishTemplatesTo(contents, environmentPath).catch((error: unknown) => logError('Vorlagen lesen', error))
  })
  return disposeAll([
    router.handle(workflow.show, async (_input, sender) => {
      const environment = windowRegistry().environmentOf(sender)
      if (environment) showWorkflow(environment.path, (await configOf(environment.path)).root, sender)
    }),
    router.handle(workflow.config, (_input, sender) => stateOf(environmentPathOf(sender))),
    router.handle(workflow.preferences, () => boardPreferences()),
    router.on(workflow.setPreferences, (change) => setBoardPreferences(change)),
    router.handle(workflow.backlogCollapsed, () => backlogCollapsed()),
    router.on(workflow.setBacklogCollapsed, ({ environment, sections }) => setBacklogCollapsed(environment, sections)),
    router.handle(workflow.checkRoot, async (root, sender) => {
      const resolved = await resolveRoot(environmentPathOf(sender), root)
      return 'problem' in resolved ? resolved.problem : null
    }),
    router.handle(workflow.saveConfig, async ({ config: input, hash }, sender) => {
      const environmentPath = environmentPathOf(sender)
      const language = processLanguage()
      const wanted = normalizeConfig(input, workflowDefaults(language))
      // Ein unbrauchbarer Pfad fällt beim Prüfen auf die Vorgabe zurück; das hier meldet ihn.
      const resolved = await resolveRoot(environmentPath, input.root)
      // Ein Ordner, den es noch nicht gibt, ist erlaubt: „Neues Feature“ legt ihn an. Nur nicht hinter einem Verweis nach draußen.
      const problem = 'problem' in resolved && resolved.problem === 'missing' && (await checkReference(environmentPath, input.root)) === undefined
        ? 'outside' as const
        : 'problem' in resolved && resolved.problem !== 'missing' ? resolved.problem : undefined
      if (problem) return { kind: 'invalid' as const, problem }
      const before = await stateOf(environmentPath)
      // Der Dialog hat einen anderen Stand bearbeitet: Die Datei im Repository ist entstanden, verschwunden oder geändert.
      if (before.hash !== hash) {
        publishConfig(environmentPath, before)
        return { kind: 'changed' as const, state: before }
      }
      if (before.source === 'repo') {
        const written = await writeRepoConfig(environmentPath, wanted, before.hash ?? '', !(await hasFileTemplates(environmentPath)))
        const after = await stateOf(environmentPath)
        if (written.kind === 'failed') return { kind: 'failed' as const, message: written.message }
        if (written.kind !== 'saved') {
          publishConfig(environmentPath, after)
          return { kind: 'changed' as const, state: after }
        }
        publishConfig(environmentPath, after)
        return { kind: 'saved' as const, state: after }
      }
      saveWorkflowConfig(appData(), environmentPath, wanted, language)
      const after = await stateOf(environmentPath)
      // Alle Fenster dieser Umgebung lesen vom neuen Ordner.
      publishConfig(environmentPath, after)
      return { kind: 'saved' as const, state: after }
    }),
    router.handle(workflow.storeConfigInRepo, async (_input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const before = await stateOf(environmentPath)
      if (before.source === 'repo') return { kind: 'exists' as const, state: before }
      const carried = before.source === 'local' ? storedWorkflowEntry(appData(), environmentPath) : undefined
      const written = await writeRepoConfig(environmentPath, before.config, null, !(await hasFileTemplates(environmentPath)), carried)
      const after = await stateOf(environmentPath)
      if (written.kind === 'refused') return { kind: 'refused' as const }
      if (written.kind === 'failed') return { kind: 'failed' as const, message: written.message }
      publishConfig(environmentPath, after)
      return written.kind === 'saved' ? { kind: 'saved' as const, state: after } : { kind: 'exists' as const, state: after }
    }),
    router.handle(workflow.ticketImage, ({ ticket, src }, sender) => readTicketImage(environmentPathOf(sender), ticket, src)),
    router.handle(workflow.update, async ({ path, hash, change }, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await updateTicket(environmentPath, await configOf(environmentPath), path, hash, change, processLanguage())
      refreshWorkflow(sender)
      return result
    }),
    router.handle(workflow.createTicket, async (input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await createTicket(environmentPath, await configOf(environmentPath), input, processLanguage())
      refreshWorkflow(sender)
      return result
    }),
    router.handle(workflow.createFeature, async (input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const config = await configOf(environmentPath)
      const result = await createFeature(environmentPath, config, input, processLanguage())
      // Ein eben angelegter Basisordner braucht einen Wächter.
      showWorkflow(environmentPath, config.root, sender)
      refreshWorkflow(sender)
      return result
    }),
    router.handle(workflow.editFeature, async (input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await editFeature(environmentPath, await configOf(environmentPath), input, processLanguage())
      refreshWorkflow(sender)
      return result
    }),
    router.handle(workflow.assignEpic, async (input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await assignEpic(environmentPath, await configOf(environmentPath), input, processLanguage())
      refreshWorkflow(sender)
      return result
    }),
    router.handle(workflow.sunsetFeature, async (input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await setFeatureSunset(environmentPath, await configOf(environmentPath), input, processLanguage())
      refreshWorkflow(sender)
      return result
    }),
    router.handle(workflow.templates, (_input, sender) => readTemplateLists(environmentPathOf(sender), localTemplatesFolder())),
    router.handle(workflow.saveTemplate, async ({ origin, id, template, hash }, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await writeTemplate(templateStore(origin, environmentPath), id, template, hash)
      if (result.kind === 'saved') publishTemplates(origin, environmentPath)
      return result
    }),
    router.handle(workflow.planTemplates, async ({ origin }, sender) => {
      const environmentPath = environmentPathOf(sender)
      return planBuiltinTemplates(templateStore(origin, environmentPath), await seedSet(environmentPath))
    }),
    router.handle(workflow.seedTemplates, async ({ origin }, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await seedBuiltinTemplates(templateStore(origin, environmentPath), await seedSet(environmentPath))
      if (result.some(({ action }) => action === 'create')) publishTemplates(origin, environmentPath)
      return result
    }),
    router.handle(workflow.deleteTemplate, async ({ origin, id, hash }, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await deleteTemplate(templateStore(origin, environmentPath), id, hash)
      if (result.kind === 'deleted') publishTemplates(origin, environmentPath)
      return result
    }),
    router.handle(workflow.pendingLinks, (_input, sender) => pendingLinks(environmentPathOf(sender))),
    router.on(workflow.rememberLink, (link, sender) => publishLinks(environmentPathOf(sender), rememberLink(environmentPathOf(sender), link))),
    router.on(workflow.forgetLink, ({ sessionId }, sender) => publishLinks(environmentPathOf(sender), forgetLink(environmentPathOf(sender), sessionId))),
    router.handle(workflow.existing, async (paths, sender) => {
      const environmentPath = environmentPathOf(sender)
      const entries = await Promise.all(paths.map(async (path) => {
        const inside = await checkReference(environmentPath, path)
        const found = inside === undefined ? undefined : await resolveEntry(environmentPath, inside)
        return [path, !!found?.target] as const
      }))
      return Object.fromEntries(entries)
    })
  ])
}
