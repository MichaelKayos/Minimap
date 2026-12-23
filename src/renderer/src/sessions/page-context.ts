/**
 * Was die sichtbare Seite des Hauptbereichs ist, ohne Vue: für den Composer der rechten
 * Seitenleiste, der weiß, was der Nutzer sieht, es dem Auftrag mitgibt und dazu passende
 * Schnellaktionen anbietet. Die Ansicht ist typisiert (`ViewSubject`, agenten-zugriff/05); ihren Text
 * baut `viewText` aus `src/shared/agent-api/`, dieselbe Fassung wie später `view.show`.
 */
import type { ViewSubject } from '../../../shared/agent-api/view'
import { pageKindOf, subjectLabel, viewText, type ViewWords } from '../../../shared/agent-api/view-text'
import type { Messages } from '../../../shared/i18n'

type QuickAction = keyof Messages['sidebar']['pageContext']['actions']

export interface PageContext {
  /** Was die Seite zeigt, mit Kennungen und kurzen Angaben. */
  subject: ViewSubject
  /** Weitere sichtbare Felder einer geteilten Ansicht. */
  panes: ViewSubject[]
  /** Die Datei der Seite relativ zum Ordner der Umgebung; sie geht als Verweis mit. */
  file?: string | undefined
}

const actions: Record<ReturnType<typeof pageKindOf>, QuickAction[]> = {
  grid: ['sessionsStatus'],
  file: ['explainFile', 'reviewFile'],
  session: ['summarizeSession'],
  shell: ['explainTerminal'],
  diff: ['reviewDiff', 'commitMessage'],
  run: ['summarizeSession'],
  board: ['nextTicket', 'featureStatus'],
  features: ['prioritize'],
  workflows: ['explainPage'],
  review: ['reviewDiff'],
  worktree: ['sessionsStatus'],
  page: ['explainPage']
}

export function pageContext(
  subject: ViewSubject,
  options: { panes?: readonly ViewSubject[]; file?: string | undefined } = {}
): PageContext {
  return { subject, panes: [...(options.panes ?? [])], file: options.file }
}

/** Die Schnellaktionen der Seite, die wichtigste zuerst. */
export function quickActions(context: PageContext | undefined): QuickAction[] {
  return context ? actions[pageKindOf(context.subject)] : []
}

/** Kurz für den Chip: Art der Seite und was sie zeigt. */
export function pageLabel(context: PageContext, words: Messages['sidebar']['pageContext']): string {
  return subjectLabel(context.subject, words)
}

/** Der Text, den der Auftrag als Kontext mitbekommt (höchstens 4096 Zeichen, wie ein Zitat). */
export function pageQuote(context: PageContext, words: ViewWords): string {
  return viewText(context.subject, context.panes, words)
}

/** Der Pfad einer Datei relativ zur Umgebung; außerhalb der Umgebung keiner. */
export function entryOf(path: string, root: string | undefined): string | undefined {
  const normalized = path.replaceAll('\\', '/')
  if (!/^([a-zA-Z]:)?\//.test(normalized)) return normalized || undefined
  const base = root?.replaceAll('\\', '/').replace(/\/$/, '')
  if (!base || !normalized.toLowerCase().startsWith(base.toLowerCase() + '/')) return undefined
  return normalized.slice(base.length + 1) || undefined
}
