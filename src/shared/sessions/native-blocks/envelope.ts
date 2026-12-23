import * as v from 'valibot'
import { identifier, sequence } from '../native-values'

/**
 * Die gemeinsame Hülle jedes Inhaltsblocks (chatverlauf.md, Rendervertrag). Session und Lauf trägt das
 * Ereignis. Eine App-Aktion gehört nie in den Block: Sie kommt über einen eigenen Vertrag.
 */
export const blockEnvelope = {
  blockId: identifier,
  /** Der Beitrag, zu dem der Block gehört. */
  messageId: identifier,
  order: sequence,
  author: v.picklist(['agent', 'user']),
  origin: v.picklist(['provider', 'tool', 'app']),
  /** Eine höhere Fassung ersetzt die Anzeige an derselben Stelle. */
  version: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
  status: v.picklist(['streaming', 'complete', 'failed', 'interrupted', 'incomplete']),
  /** Die Textalternative: lesbar ohne Darstellung, auch als Rückfall. */
  alt: v.pipe(v.string(), v.nonEmpty(), v.maxLength(20000))
}

/** Ein Blocktyp: Hülle, Typname und sein eigener Inhalt, ohne weitere Felder. */
export function defineBlock<const T extends string, E extends v.ObjectEntries>(type: T, entries: E) {
  return v.strictObject({ ...blockEnvelope, type: v.literal(type), ...entries })
}

export const blockText = (limit: number) => v.pipe(v.string(), v.nonEmpty(), v.maxLength(limit))
