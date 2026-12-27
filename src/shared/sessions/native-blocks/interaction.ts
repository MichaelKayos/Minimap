import * as v from 'valibot'
import { counterSchema, ID_PATTERN } from '../../interactions/ids'
import { defineBlock } from './envelope'

/** Die Art einer Interaktion im Verlauf: geführte Schritte, Entscheidung, Quiz oder Bericht. */
const INTERACTION_BLOCK_KINDS = ['guided', 'decision', 'quiz', 'report'] as const
export type InteractionBlockKind = (typeof INTERACTION_BLOCK_KINDS)[number]

/**
 * Ein Verweis auf eine Interaktion an ihrer Stelle im Gespräch (native-agent-sessions/47): nur ID, Fassung und
 * Art. Frage, Auswahl und Antwort liest der Renderer aus demselben Stand wie die Übersicht, nie aus dem Block.
 */
export const interactionBlock = defineBlock('interaction', {
  kind: v.picklist(INTERACTION_BLOCK_KINDS),
  interactionId: v.pipe(v.string(), v.regex(ID_PATTERN)),
  /** Die Fassung, die der Agent an dieser Stelle zeigte; eine neuere aus dem Stand ersetzt sie. */
  interactionVersion: counterSchema
})
