/**
 * Die Beschriftung eines Felds im Baustein (agent-driven-interactions/45, 53): sources, bug, handoff und adr tragen im Baum
 * nur den Feldnamen der Antwort (der Inhalt ist sprachlos), das Wort kommt aus dem Katalog. Jedes andere Blatt
 * behält die Beschriftung des Agenten, auch wenn es zufällig wie ein Feld heißt.
 */
import type { InteractionMessages } from '../../../shared/i18n/de/interactions'
import type { FrameItem } from '../../../shared/interactions/frame'
import type { ComposeLeaf } from '../../../shared/interactions/quick/compose-tree'

const FIELD_BLOCKS: ReadonlySet<FrameItem['block']> = new Set(['sources', 'bug', 'handoff', 'adr'])

type FieldName = Exclude<keyof InteractionMessages['fields'], 'picked'>

const isFieldName = (words: InteractionMessages, id: string): id is FieldName =>
  id !== 'picked' && Object.hasOwn(words.fields, id)

export function fieldLabelOf(item: FrameItem, leaf: ComposeLeaf, words: InteractionMessages): string {
  if (!FIELD_BLOCKS.has(item.block) || !isFieldName(words, leaf.id)) return leaf.label
  return words.fields[leaf.id]
}
