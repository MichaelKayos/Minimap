/** Merkt sich die Workflow-Einstellungen je Umgebung in einer JSON-Datei. */
import type { AbsolutePath } from '../../shared/brands'
import type { Language } from '../../shared/i18n'
import { messagesFor } from '../../shared/i18n'
import { defaultConfig, normalizeConfig } from '../../shared/workflow/config'
import type { WorkflowConfig } from '../../shared/workflow/model'
import { defaultBoardPrompts, defaultFeaturePrompts, defaultPrompts } from '../../shared/workflow/prompt'
import { Failed } from '../../shared/failure'
import type { BoardConfig } from '../ports/board-config'

/** Was gilt, bis der Nutzer etwas speichert. Spaltennamen und Vorlage folgen der Sprache. */
export function workflowDefaults(language: Language): WorkflowConfig {
  return defaultConfig(
    messagesFor(language).workflow.defaultColumns,
    defaultPrompts[language],
    defaultFeaturePrompts[language],
    defaultBoardPrompts[language]
  )
}

/** Ohne gespeicherten Eintrag gilt die Vorgabe. Von Hand Geändertes wird geprüft. */
export function workflowConfig(data: BoardConfig, environmentPath: AbsolutePath, language: Language): WorkflowConfig {
  const defaults = workflowDefaults(language)
  const read = data.read(environmentPath, defaults)
  if ('reason' in read) throw new Failed('unexpected')
  return read.value
}

/** Der gespeicherte lokale Eintrag, so wie er in der Datei steht, samt unbekannter Schlüssel. */
export function storedWorkflowEntry(data: BoardConfig, environmentPath: AbsolutePath): unknown {
  const exported = data.exportEntry(environmentPath)
  if ('reason' in exported) throw new Failed('unexpected')
  return exported.value
}

/**
 * Speichert die geprüfte Konfiguration. Schlüssel des bisherigen Eintrags,
 * die die App nicht kennt, bleiben dahinter stehen, auch in den Einträgen von
 * `epics` (workflow-board/48); zurück kommt nur die geprüfte Konfiguration.
 */
export function saveWorkflowConfig(
  data: BoardConfig,
  environmentPath: AbsolutePath,
  config: WorkflowConfig,
  language: Language
): WorkflowConfig {
  const next = normalizeConfig(config, workflowDefaults(language))
  if (data.save(environmentPath, next)) throw new Failed('unexpected')
  return next
}
