/** Anfragen des Bereichs Workflow-Board. */
import { join } from 'node:path'
import { app } from 'electron'
import { workflow } from '../../../shared/contract/workflow'
import { currentLanguage } from '../../../shared/i18n/current'
import { normalizeConfig } from '../../../shared/workflow/config'
import { publish } from '../publish'
import { environmentOf, environmentWindowContents } from '../../windows'
import { resolveEntry } from '../../explorer/entries'
import { saveWorkflowConfig, workflowConfig, workflowDefaults } from '../../workflow/config-store'
import { resolveRoot } from '../../workflow/read'
import { boardPreferences, setBoardPreferences } from '../../workflow/preferences'
import { refreshWorkflow, showWorkflow } from '../../workflow/watch'
import { checkReference, createFeature, createTicket, editFeature, setFeatureSunset, updateTicket } from '../../workflow/write'
import type { AppRouter } from '../sender'
import type { Disposable } from '../window-scope'
import { disposeAll } from './dispose-all'
import { environmentPathOf } from './window'

const configFilePath = (): string => join(app.getPath('userData'), 'workflow.json')

const configOf = (environmentPath: string): ReturnType<typeof workflowConfig> =>
  workflowConfig(configFilePath(), environmentPath, currentLanguage())

export function routeWorkflow(router: AppRouter): Disposable {
  return disposeAll([
    router.on(workflow.show, (_input, sender) => {
      const environment = environmentOf(sender)
      if (environment) showWorkflow(environment.path, configOf(environment.path).root, sender)
    }),
    router.handle(workflow.config, (_input, sender) => configOf(environmentPathOf(sender))),
    router.handle(workflow.preferences, () => boardPreferences()),
    router.on(workflow.setPreferences, (change) => setBoardPreferences(change)),
    router.handle(workflow.checkRoot, async (root, sender) => {
      const resolved = await resolveRoot(environmentPathOf(sender), root)
      return 'problem' in resolved ? resolved.problem : undefined
    }),
    router.handle(workflow.saveConfig, async (input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const language = currentLanguage()
      const wanted = normalizeConfig(input, workflowDefaults(language))
      // Ein unbrauchbarer Pfad fällt beim Prüfen auf die Vorgabe zurück; das hier meldet ihn.
      const resolved = await resolveRoot(environmentPath, input.root)
      // Ein Ordner, den es noch nicht gibt, ist erlaubt: „Neues Feature“ legt ihn an. Nur nicht hinter einem Verweis nach draußen.
      const problem = 'problem' in resolved && resolved.problem === 'missing' && (await checkReference(environmentPath, input.root)) === undefined
        ? 'outside' as const
        : 'problem' in resolved && resolved.problem !== 'missing' ? resolved.problem : undefined
      if (problem) return { kind: 'invalid' as const, problem }
      const config = saveWorkflowConfig(configFilePath(), environmentPath, wanted, language)
      // Alle Fenster dieser Umgebung lesen vom neuen Ordner.
      for (const { environment, contents } of environmentWindowContents()) {
        if (environment.path !== environmentPath) continue
        publish(contents, workflow.configChanged, config)
        showWorkflow(environmentPath, config.root, contents)
      }
      return { kind: 'saved' as const, config }
    }),
    router.handle(workflow.update, async ({ path, hash, change }, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await updateTicket(environmentPath, configOf(environmentPath), path, hash, change, currentLanguage())
      refreshWorkflow(sender)
      return result
    }),
    router.handle(workflow.createTicket, async (input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await createTicket(environmentPath, configOf(environmentPath), input, currentLanguage())
      refreshWorkflow(sender)
      return result
    }),
    router.handle(workflow.createFeature, async (input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const config = configOf(environmentPath)
      const result = await createFeature(environmentPath, config, input, currentLanguage())
      // Ein eben angelegter Basisordner braucht einen Wächter.
      showWorkflow(environmentPath, config.root, sender)
      refreshWorkflow(sender)
      return result
    }),
    router.handle(workflow.editFeature, async (input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await editFeature(environmentPath, configOf(environmentPath), input, currentLanguage())
      refreshWorkflow(sender)
      return result
    }),
    router.handle(workflow.sunsetFeature, async (input, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await setFeatureSunset(environmentPath, configOf(environmentPath), input, currentLanguage())
      refreshWorkflow(sender)
      return result
    }),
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
