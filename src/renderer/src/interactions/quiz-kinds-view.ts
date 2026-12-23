/**
 * Reine Hilfen für die Aufgabenarten aus Ticket 39 im Baustein `quiz`: Antworten und Lösungen von Zuordnung,
 * Reihenfolge und Lückentext als Wörter, der Bereich unter einem Punkt im Bild und das Umschalten einer Markierung.
 */
import type { QuizFrameTask } from '../../../shared/interactions/quick/quiz'

type Region = NonNullable<QuizFrameTask['regions']>[number]

/** Der erste Bereich unter einem Punkt; Lage in Tausendsteln des Bildes, Ränder eingeschlossen. */
export function regionAt(regions: readonly Region[], x: number, y: number): string | undefined {
  return regions.find(
    (region) => x >= region.x && x <= region.x + region.width && y >= region.y && y <= region.y + region.height
  )?.id
}

/** Die Markierungen mit `id` umgeschaltet, in der Reihenfolge von `order`. */
export function toggledId(chosen: readonly string[], id: string, order: readonly string[]): string[] {
  const next = chosen.includes(id) ? chosen.filter((each) => each !== id) : [...chosen, id]
  return order.filter((each) => next.includes(each))
}

const labelIn = (list: readonly { id: string; label: string }[] | undefined, id: string) =>
  list?.find((entry) => entry.id === id)?.label ?? id

/** Eine Zuordnung oder ein Lückentext in Wörtern; `undefined` für andere Arten. */
export function recordText(
  task: QuizFrameTask | undefined,
  value: Readonly<Record<string, string>>
): string | undefined {
  const own = (id: string) => (Object.hasOwn(value, id) ? value[id] : undefined)
  if (task?.kind === 'matching')
    return (task.prompts ?? [])
      .flatMap((prompt) => {
        const target = own(prompt.id)
        return target === undefined ? [] : [`${prompt.label} → ${labelIn(task.options, target)}`]
      })
      .join(' · ')
  if (task?.kind === 'cloze')
    return (task.segments ?? [])
      .map((segment) => ('gap' in segment ? `[${own(segment.gap) ?? '…'}]` : segment.text))
      .join('')
  return undefined
}

/** Eine Folge oder Auswahl in Wörtern: Reihenfolge nummeriert, sonst die Beschriftungen. */
export function idsText(task: QuizFrameTask | undefined, ids: readonly string[]): string {
  const labels = ids.map((id) => labelIn(task?.options, id))
  return task?.kind === 'ordering'
    ? labels.map((label, index) => `${index + 1}. ${label}`).join(' · ')
    : labels.join(' · ')
}
