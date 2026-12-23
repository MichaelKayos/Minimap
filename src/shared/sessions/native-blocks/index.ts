import * as v from 'valibot'
import { identifier } from '../native-values'
import { blockEnvelope } from './envelope'
import { codeBlock } from './code'
import { datasetFits } from '../../datasets/dataset'
import { dataBlock } from './data'
import { diagramBlock } from './diagram'
import { markdownBlock } from './markdown'
import { mathBlock } from './math'
import { unsupportedBlock } from './unsupported'
import { interactionBlock } from './interaction'
import { mediaBlock, mediaFits } from './media'

/**
 * Je Blocktyp eine Datei und eine Zeile; der Rückfall steht zuletzt. Ein neuer Typ braucht außerdem seine
 * Ansicht `NativeBlock<Typ>.vue` mit einer Zeile in `NativeBlock.vue`, seinen Fall in
 * `sessions/native-block-view.ts` und sein Wort unter `nativeChat.blocks.kind` (de und en). Eine Variante nimmt
 * nur reine Objekte: Prüfungen über mehrere Felder eines Typs hängen am `v.check` von `known` (wie `datasetFits`).
 */
// prettier-ignore
const registered = [
  markdownBlock,
  codeBlock,
  mathBlock,
  diagramBlock,
  interactionBlock,
  dataBlock,
  mediaBlock,
  unsupportedBlock
] as const

const known = v.pipe(
  v.variant('type', registered),
  // Prüfungen über mehrere Felder eines Typs; ein unpassender Inhalt fällt auf die Textalternative zurück.
  v.check((block) => block.type !== 'data' || datasetFits(block)),
  v.check((block) => block.type !== 'media' || mediaFits(block))
)
export type NativeBlock = v.InferOutput<typeof known>

/** Der Vertrag zwischen Hauptprozess, Speicher und Renderer: nur registrierte Typen. */
export const nativeBlock = known

/** Eine gültige Hülle mit unbekanntem oder ungültigem Inhalt bleibt als Textalternative lesbar. */
const fallback = v.pipe(
  v.looseObject({ ...blockEnvelope, type: identifier }),
  v.transform(({ blockId, messageId, order, author, origin, version, status, alt, type }): NativeBlock => ({
    blockId,
    messageId,
    order,
    author,
    origin,
    version,
    status,
    alt,
    type: 'unsupported',
    original: type
  }))
)

const foreign = v.union([known, fallback])

/**
 * Prüft einen fremden Block, bevor er ein Ereignis wird. Eine unbekannte Variante fällt auf ihre
 * Textalternative zurück; nur eine ungültige Hülle wird abgewiesen.
 */
export function readNativeBlock(raw: unknown): NativeBlock | { reason: 'invalid' } {
  const result = v.safeParse(foreign, raw)
  return result.success ? result.output : { reason: 'invalid' }
}

export { bindBlockAction } from './binding'
