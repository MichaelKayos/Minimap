/**
 * Regeln der Feature-Übersicht und von „Workflow konfigurieren“, ohne Vue:
 * warum eine Spalte bleiben muss, ob ein Entwurf geändert ist und Hinweistexte mit `Code`.
 */
import type { Messages } from '../../../shared/i18n'
import type { WorkflowConfig } from '../../../shared/workflow/model'

/** Warum eine Spalte nicht entfernt werden kann, oder `undefined`: Sie kann weg. */
type KeepReason = 'closed' | 'used' | 'minimum'

export function keepReason(config: WorkflowConfig, id: string, usedStages: readonly string[]): KeepReason | undefined {
  if (id === config.mapping.resolved) return 'closed'
  if (usedStages.includes(id)) return 'used'
  if (config.columns.length <= 2) return 'minimum'
  return undefined
}

/**
 * Geändert gegenüber dem gespeicherten Stand? Beide sind reine Daten aus JSON.
 * `epics` zählt nicht: Der Dialog hat dafür keine Oberfläche, und Epics ändern
 * sich an anderer Stelle (beim Speichern gilt immer der aktuelle Stand).
 */
export function isDirty(draft: WorkflowConfig | undefined, saved: WorkflowConfig | undefined): boolean {
  if (!draft || !saved) return false
  const { epics: _draftEpics, ...draftRest } = draft
  const { epics: _savedEpics, ...savedRest } = saved
  return JSON.stringify(draftRest) !== JSON.stringify(savedRest)
}

/** Ein Hinweis, zerlegt: `{{…}}` und Text in Backticks erscheinen als Code. */
export function codeParts(text: string): { text: string; code: boolean }[] {
  return text
    .split(/(\{\{[^}]+\}\}|`[^`]+`)/)
    .filter(Boolean)
    .map((part) =>
      part.startsWith('`') && part.endsWith('`') && part.length > 1
        ? { text: part.slice(1, -1), code: true }
        : { text: part, code: /^\{\{[^}]+\}\}$/.test(part) }
    )
}

/**
 * Der Hinweis im Fuß von „Workflow konfigurieren“: ein Fehler beim Speichern
 * vor dem, was das Speichern aufhält. Ohne beides keiner.
 */
export function footerNote(
  failure: string | undefined,
  blocker: string | undefined
): { text: string; error: boolean } | undefined {
  if (failure) return { text: failure, error: true }
  if (blocker) return { text: blocker, error: false }
  return undefined
}

/** Der Satz zum Grund, der das Speichern aufhält (`saveBlocker`); ohne Grund keiner (infrastructure/27). */
export function blockerNote(
  reason: 'root' | 'title' | undefined,
  texts: Pick<Messages['workflow']['config'], 'blockedRoot' | 'blockedTitle'>
): string | undefined {
  if (reason === 'root') return texts.blockedRoot
  return reason === 'title' ? texts.blockedTitle : undefined
}

/** Die erste nicht leere Zeile einer Vorlage, für die eingeklappte Ansicht. */
export function firstLine(template: string): string {
  return (
    template
      .split('\n')
      .map((line) => line.trim())
      .find(Boolean) ?? ''
  )
}
