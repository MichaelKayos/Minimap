/** Anfragen des Bereichs Workflow-Board. */
import { join } from 'node:path'
import type { AbsolutePath } from '../../../shared/brands'
import { workflow } from '../../../shared/contract/workflow'
import { processLanguage } from '../../../shared/i18n/current'
import { normalizeConfig } from '../../../shared/workflow/config'
import type { Logger } from '../../ports/logger'
import type { AppData } from '../../ports/app-data'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppFiles } from '../../host'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { ShellHost } from '../../ports/host-shell'
import type { PreviewWatch } from '../../explorer'
import type { RootProblem } from '../../../shared/workflow/model'
import { mergeTemplates, type TemplateFileOrigin } from '../../../shared/workflow/templates'
import {
  saveWorkflowConfig,
  storedWorkflowEntry,
  workflowDefaults,
  readTicketImage,
  ticketImageToOpen,
  resolveRoot,
  writeRepoConfig,
  type Board,
  type BoardWrite,
  deleteTemplate,
  planBuiltinTemplates,
  readTemplateLists,
  seedBuiltinTemplates,
  type TemplateStore,
  writeTemplate,
  assignEpic,
  editFeature,
  linkFeatureSession,
  unlinkFeatureSession,
  checkReference,
  existingEntries,
  createFeature,
  setFeatureSunset,
  createTicket,
  updateTicket,
  localTemplates,
  publishConfig,
  publishLinks,
  publishTemplates,
  workflowConfigOf,
  workflowState,
  copyOfTicket
} from '../../workflow'
import { forgetLink, pendingLinks, rememberLink } from '../../../shared/workflow/pending-links'
import { adoptsConfigPrompts, builtinTemplates } from '../../../shared/workflow/builtin-templates'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import type { ImageResources } from '../../page/image-resources'
import type { ScopeOf } from '../../page/window-scope'
import { environmentPathIn } from './window'

/** Was die Routen des Boards brauchen. Kommt aus dem Zusammenbau (`app/compose.ts`). */
export interface WorkflowParts {
  files: EnvironmentFiles
  images: ImageResources
  /** Das Board: Gedächtnis des Lesens, Warteschlange und Wächter der Fenster (architecture/94). */
  board: Board
  appData: AppData
  appFiles: Pick<AppFiles, 'file'>
  registry: Pick<WindowRegistry, 'environmentOf' | 'environmentPages'>
  /** „Datei öffnen“ eines Tickets aus einem Worktree (worktree-management/12). */
  shell: Pick<ShellHost, 'openPath'>
  /** Die Vorschau der Worktree-Kopie eines Tickets (worktree-management/23). */
  previews: Pick<PreviewWatch, 'showPreview' | 'begin'>
  scopeOf: ScopeOf
  log: Logger
}

const templateStore = (
  parts: WorkflowParts,
  origin: TemplateFileOrigin,
  environmentPath: AbsolutePath
): TemplateStore => (origin === 'repo' ? { origin, environmentPath } : localTemplates(parts))

/**
 * Der Satz, der als Dateien angelegt wird: der eingebaute in der Sprache der
 * App, mit den Texten aus `prompt`, `featurePrompt` und `boardPrompt`, auch
 * wenn es schon andere Datei-Vorlagen gibt (sonst gingen eigene Prompts verloren).
 */
async function seedSet(
  parts: WorkflowParts,
  environmentPath: AbsolutePath
): Promise<ReturnType<typeof builtinTemplates>> {
  return builtinTemplates(processLanguage(), await workflowConfigOf(parts, environmentPath))
}

/**
 * Kommen `prompt`, `featurePrompt` und `boardPrompt` noch in
 * `.minimap/workflow.json`? Nur solange sie Quelle sind: keine Datei-Vorlage
 * (Repo oder lokal) bietet einen Einstieg der Vorgaben an, die sie übernehmen
 * (`adoptsConfigPrompts`, session-templates/04, always-on-agents/05).
 */
async function keepsConfigPrompts(parts: WorkflowParts, environmentPath: AbsolutePath): Promise<boolean> {
  const lists = await readTemplateLists(parts.files, environmentPath, localTemplates(parts))
  return adoptsConfigPrompts(mergeTemplates(lists.repo, lists.local))
}

/** Was ein Schreiber des Boards braucht, einmal je Anfrage gebaut (architecture/98). */
const boardWriteOf = async (parts: WorkflowParts, environmentPath: AbsolutePath): Promise<BoardWrite> => ({
  state: parts.board.state,
  files: parts.files,
  environmentPath,
  config: await workflowConfigOf(parts, environmentPath),
  language: processLanguage()
})

/**
 * Was am Ordner der Tickets nicht geht, wenn man ihn speichern will. Ein unbrauchbarer Pfad fällt beim
 * Prüfen auf die Vorgabe zurück; das hier meldet ihn. Ein Ordner, den es noch nicht gibt, ist erlaubt:
 * „Neues Feature“ legt ihn an. Nur nicht hinter einem Verweis nach draußen.
 */
async function rootProblem(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  root: string
): Promise<RootProblem | undefined> {
  const resolved = await resolveRoot(files, environmentPath, root)
  if (!('problem' in resolved)) return undefined
  if (resolved.problem !== 'missing') return resolved.problem
  return (await checkReference(files, environmentPath, root)) === undefined ? 'outside' : undefined
}

export function routeWorkflow(router: AppRouter, parts: WorkflowParts): Disposable {
  const { files, appData, registry } = parts
  const environmentPathOf = environmentPathIn(registry)
  return router.area(workflow, {
    show: async (_input, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment)
        parts.board.watch.showWorkflow(environment.path, (await workflowConfigOf(parts, environment.path)).root, sender)
    },
    config: (_input, sender) => workflowState(parts, environmentPathOf(sender)),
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
      const before = await workflowState(parts, environmentPath)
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
          await keepsConfigPrompts(parts, environmentPath)
        )
        const after = await workflowState(parts, environmentPath)
        if (written.kind === 'failed') return written
        if (written.kind !== 'saved') {
          publishConfig(parts, environmentPath, after)
          return { kind: 'changed' as const, state: after }
        }
        publishConfig(parts, environmentPath, after)
        return { kind: 'saved' as const, state: after }
      }
      saveWorkflowConfig(appData, environmentPath, wanted, language)
      const after = await workflowState(parts, environmentPath)
      // Alle Fenster dieser Umgebung lesen vom neuen Ordner.
      publishConfig(parts, environmentPath, after)
      return { kind: 'saved' as const, state: after }
    },
    storeConfigInRepo: async (_input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const before = await workflowState(parts, environmentPath)
      if (before.source === 'repo') return { kind: 'exists' as const, state: before }
      const carried = before.source === 'local' ? storedWorkflowEntry(appData, environmentPath) : undefined
      const written = await writeRepoConfig(
        files,
        environmentPath,
        before.config,
        null,
        await keepsConfigPrompts(parts, environmentPath),
        carried
      )
      const after = await workflowState(parts, environmentPath)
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
      const owner = parts.images.forPage(sender)
      const ticketRoot = async () =>
        (await copyOfTicket(parts.board.state, files, environmentPath, ticket)) ?? environmentPath
      const root = await ticketRoot()
      const image = await readTicketImage(files, root, ticket, src)
      if (image.kind !== 'image') return image
      const url = owner.issue({ root, entry: image.entry, ticketRoot })
      return url ? { kind: 'image' as const, url } : { kind: 'refused' as const }
    },
    releaseTicketImage: (url, sender) => parts.images.forPage(sender).revoke(url),
    // Nur die Datei der geltenden Fassung, aus dem Ordner, den der Hauptprozess bestimmt.
    openTicketFile: async ({ path }, sender) => {
      const copy = await copyOfTicket(parts.board.state, files, environmentPathOf(sender), path)
      if (copy === undefined) return { kind: 'main' as const }
      const opened = await parts.shell.openPath(join(copy, ...path.split('/')))
      return { kind: opened === null ? ('opened' as const) : ('failed' as const) }
    },
    // Die Kopie im Worktree in der Vorschau: Der Worktree ist die Wurzel des Lesens, der Datei-Port hält die Datei darin.
    // Meldet das Feld während des Suchens anderes, startet kein Wächter mehr (`begin`).
    showTicketCopy: async ({ slot, path }, sender) => {
      const environmentPath = environmentPathOf(sender)
      const current = parts.previews.begin(sender, slot)
      const copy = await copyOfTicket(parts.board.state, files, environmentPath, path)
      if (!current()) return { kind: 'stale' as const }
      parts.previews.showPreview(copy ?? environmentPath, slot, copy === undefined ? undefined : path, sender)
      return copy === undefined ? { kind: 'main' as const } : { kind: 'shown' as const, worktree: copy }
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
      const result = await updateTicket(await boardWriteOf(parts, environmentPath), path, hash, change)
      parts.board.watch.refreshWorkflow(sender)
      return result
    },
    createTicket: async (input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await createTicket(await boardWriteOf(parts, environmentPath), input)
      parts.board.watch.refreshWorkflow(sender)
      return result
    },
    createFeature: async (input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const write = await boardWriteOf(parts, environmentPath)
      const config = write.config
      const result = await createFeature(write, input)
      // Ein eben angelegter Basisordner braucht einen Wächter.
      parts.board.watch.showWorkflow(environmentPath, config.root, sender)
      parts.board.watch.refreshWorkflow(sender)
      return result
    },
    editFeature: async (input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await editFeature(await boardWriteOf(parts, environmentPath), input)
      parts.board.watch.refreshWorkflow(sender)
      return result
    },
    linkFeatureSession: async (input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await linkFeatureSession(await boardWriteOf(parts, environmentPath), input)
      parts.board.watch.refreshWorkflow(sender)
      return result
    },
    unlinkFeatureSession: async (input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await unlinkFeatureSession(await boardWriteOf(parts, environmentPath), input)
      parts.board.watch.refreshWorkflow(sender)
      return result
    },
    assignEpic: async (input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await assignEpic(await boardWriteOf(parts, environmentPath), input)
      parts.board.watch.refreshWorkflow(sender)
      return result
    },
    sunsetFeature: async (input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await setFeatureSunset(await boardWriteOf(parts, environmentPath), input)
      parts.board.watch.refreshWorkflow(sender)
      return result
    },
    templates: (_input, sender) => readTemplateLists(files, environmentPathOf(sender), localTemplates(parts)),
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
    existing: (paths, sender) => existingEntries(files, environmentPathOf(sender), paths)
  })
}
