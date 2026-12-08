/**
 * Regeln der Feature-Übersicht und von „Workflow konfigurieren“, ohne Vue:
 * warum eine Spalte bleiben muss, ob ein Entwurf geändert ist, die Folge der
 * Features nach „braucht dich“ und Hinweistexte mit `Code`.
 */
import type { AttentionCounts } from '../../../../shared/workflow/board'
import type { WorkflowConfig } from '../../../../shared/workflow/model'

/** Warum eine Spalte nicht entfernt werden kann, oder `undefined`: Sie kann weg. */
type KeepReason = 'closed' | 'used' | 'minimum'

export function keepReason(config: WorkflowConfig, id: string, usedStages: readonly string[]): KeepReason | undefined {
  if (id === config.mapping.resolved) return 'closed'
  if (usedStages.includes(id)) return 'used'
  if (config.columns.length <= 2) return 'minimum'
  return undefined
}

/** Geändert gegenüber dem gespeicherten Stand? Beide sind reine Daten aus JSON. */
export function isDirty(draft: WorkflowConfig | undefined, saved: WorkflowConfig | undefined): boolean {
  if (!draft || !saved) return false
  return JSON.stringify(draft) !== JSON.stringify(saved)
}

/**
 * Features, bei denen eine Session dich braucht, zuerst, dann die mit laufender
 * Session; sonst bleibt die Folge (nach Name, wie gelesen).
 */
export function byAttention<T extends { id: string }>(features: readonly T[], attentionOf: (id: string) => AttentionCounts): T[] {
  const rank = (id: string): number => {
    const { needsYou, running } = attentionOf(id)
    return needsYou ? 0 : running ? 1 : 2
  }
  return features.map((feature, index) => ({ feature, index, rank: rank(feature.id) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(({ feature }) => feature)
}

/** Ein Hinweis, zerlegt: `{{…}}` und Text in Backticks erscheinen als Code. */
export function codeParts(text: string): { text: string; code: boolean }[] {
  return text.split(/(\{\{[^}]+\}\}|`[^`]+`)/).filter(Boolean).map((part) =>
    part.startsWith('`') && part.endsWith('`') && part.length > 1
      ? { text: part.slice(1, -1), code: true }
      : { text: part, code: /^\{\{[^}]+\}\}$/.test(part) })
}

/**
 * Der Hinweis im Fuß von „Workflow konfigurieren“: ein Fehler beim Speichern
 * vor dem, was das Speichern aufhält. Ohne beides keiner.
 */
export function footerNote(failure: string | undefined, blocker: string | undefined): { text: string; error: boolean } | undefined {
  if (failure) return { text: failure, error: true }
  if (blocker) return { text: blocker, error: false }
  return undefined
}

/** Die erste nicht leere Zeile einer Vorlage, für die eingeklappte Ansicht. */
export function firstLine(template: string): string {
  return template.split('\n').map((line) => line.trim()).find(Boolean) ?? ''
}
