/**
 * Was der Reiter „Markdown“ zeigt (M15, Ticket 67; Clickdummy Weg 08): Ziel zur Wahl, Zustand der
 * Vorschau als Wort, je Teil die Änderung und der Ausgang eines Schreibversuchs. Reine Logik ohne Vue.
 */
import type { Messages } from '../../../shared/i18n/de'
import type { Assignment } from '../../../shared/work-contexts/assignments'
import type { ExchangeOutcome, ExchangePreview, ExchangeRow } from '../../../shared/work-contexts/exchange'
import { fileProblemMessage } from '../errors/readable-error'

type Words = Messages['workContextExchange']

/** Ziele sind nur zugeordnete Arbeitskopien, die heute derselbe Ordner sind; geraten wird keines. */
export const exportTargets = (rows: readonly Assignment[]): Assignment[] =>
  rows.filter((row) => row.status === 'present')

/**
 * Vorbelegt ist die aktuelle Arbeitskopie des Fensters (gewählt, sonst der Hauptordner), wenn sie zugeordnet
 * ist; geschrieben wird erst nach „Export prüfen“ und Bestätigung.
 */
export function defaultTarget(
  targets: readonly Assignment[],
  isCurrent: (path: string) => boolean
): string | undefined {
  return targets.find((row) => isCurrent(row.path))?.checkoutId
}

/** Die Teile, die sich gegenüber der Datei ändern. */
const differences = (preview: ExchangePreview): number => preview.rows.filter((row) => row.change !== 'same').length

/** Der Zustand der Vorschau als Wort; geschützt mit Grund, sonst mit der Zahl der Unterschiede. */
export function previewState(preview: ExchangePreview, words: Words): string {
  const parts = [words.states[preview.state]]
  if (preview.cause) parts.push(words.causes[preview.cause])
  if (preview.manual) parts.push(words.reconcile.manual[preview.manual])
  if (preview.state === 'update') parts.push(words.differences(differences(preview)))
  return parts.join(' · ')
}

/** Ob die Vorschau geschrieben werden darf: nicht geschützt, nicht unverändert. */
export const writable = (preview: ExchangePreview): boolean => preview.state === 'new' || preview.state === 'update'

/**
 * Ob „Datei schreiben“ frei ist (Ticket 68): nach einem Abgleich erst, wenn jede Änderung der Datei entschieden
 * ist, und mit inzwischen zurückgehaltenen Abschnitten erst nach der gesonderten Bestätigung ihrer Entfernung.
 */
export function exportReady(preview: ExchangePreview, open: number, withdraw: boolean): boolean {
  const ready = writable(preview) || (preview.state === 'reconcile' && open === 0)
  return ready && (!preview.withdrawn || withdraw)
}

/** Der Name einer Zeile; ein nicht mehr freigegebener Teil bleibt namenlos. */
export function rowName(row: ExchangeRow, words: Words): string {
  if (row.part === 'title') return words.title
  return row.name || words.unnamed
}

/** Der Ausgang eines Schreibversuchs als Satz aus dem Katalog. */
export function outcomeText(outcome: ExchangeOutcome, words: Words, path: string): string {
  if (outcome.kind === 'written') return words.outcomes.written(outcome.path)
  if (outcome.kind === 'stopped') return words.outcomes.stopped[outcome.cause]
  if (outcome.kind === 'uncertain') return words.outcomes.uncertain
  return `${words.outcomes.failed} · ${fileProblemMessage({ reason: outcome.reason, entry: path })}`
}
