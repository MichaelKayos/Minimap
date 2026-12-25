/** Der Text eines Elements als Karte, gleich in allen C4-Szenen. */
import type { C4ElementKind, C4Relation } from '../../../interactions/c4/model'
import type { C4ResolvedElement } from '../../../interactions/c4/resolve'
import type { DiagramWords } from '../../diagram-type'
import { boxTextHeight, labelType, TEXT, type SceneBox, type SceneTone } from '../../scene'
import { monoWidth, wrapText } from '../../wrap-text'

/** Ein Kasten ohne Ort und Größe. */
export type Card = Omit<SceneBox, 'x' | 'y' | 'width' | 'height'>

const TONES: Partial<Record<C4ElementKind, SceneTone>> = {
  person: 'person',
  container: 'inner',
  component: 'inner',
  code: 'inner'
}

/** Die Technik in einer Zeile fester Breite. */
function noteOf(technology: string, width: number): string {
  if (monoWidth(technology, TEXT.note) <= width) return technology
  const fit = Math.floor(width / monoWidth('x', TEXT.note)) - 1
  return `${[...technology].slice(0, fit).join('').trimEnd()}…`
}

/** Die Karte zu einem Element; `room` nennt die Textbreite und die Zeilen für Name und Beschreibung. */
export function cardOf(
  { element, instanceOf }: Pick<C4ResolvedElement, 'element' | 'instanceOf'>,
  words: DiagramWords,
  room: { width: number; label: number; body: number },
  tone: SceneTone = TONES[element.kind] ?? 'system'
): Card {
  const kind = words.elementKind[element.kind]
  return {
    id: element.id,
    tone,
    kind: instanceOf ? `${kind}: ${instanceOf.label}` : kind,
    label: wrapText(element.label, room.width, labelType(tone).size, room.label, true),
    ...(element.technology !== undefined && { note: noteOf(element.technology, room.width) }),
    body: wrapText(element.description, room.width, TEXT.body, room.body),
    assumed: element.source === undefined,
    centered: false,
    title: [element.label, element.technology, element.description, element.source].filter(Boolean).join(' · ')
  }
}

/** Was eine Linie über ihre Verbindung sagt: der Satz mit den vollen Namen und ob ein Beleg fehlt. */
export function linkText(
  { from, to, label, protocol, source }: C4Relation,
  names: ReadonlyMap<string, string>,
  words: DiagramWords
): { title: string; assumed: boolean } {
  const sentence = words.link(names.get(from) ?? from, names.get(to) ?? to, label, protocol)
  return { title: `${sentence} · ${source ?? words.assumption}`, assumed: source === undefined }
}

export const cardHeight = (card: Card): number => 2 * TEXT.padY + boxTextHeight(card)
