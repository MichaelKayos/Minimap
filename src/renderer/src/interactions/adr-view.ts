/**
 * Was der App-Rahmen an einer Architekturentscheidung ableitet (agent-driven-interactions/53): den Modellstand als
 * Wort und die Antwortvorschau aus derselben Antwort, die der Host bekommt (`fieldPayloadOf`): gewählte Variante,
 * ihr Nachteil, Begründung, Wiedervorlage und der Modellstand, auf den sich die Entscheidung stützt.
 */
import type { InteractionMessages } from '../../../shared/i18n/de/interactions'
import type { FrameItem } from '../../../shared/interactions/frame'
import { ADR_FIELDS } from '../../../shared/interactions/quick/adr'
import { leafOf, type ComposeValues } from '../../../shared/interactions/quick/compose-tree'
import { fieldPayloadOf } from '../../../shared/interactions/quick/field-type'

/** Ob die Frage eine Architekturentscheidung ist (eigene Vorschau). */
export const isAdrBlock = (item: FrameItem): boolean => item.block === 'adr'

/** Der Modellstand als Wort; ohne Modell sagt das Wort das. */
export function modelWord(item: Pick<FrameItem, 'adr'>, words: InteractionMessages['adr']): string {
  const model = item.adr?.model
  return model ? words.model(model.version, model.revision) : words.noModel
}

const textOf = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')

/**
 * Die Vorschau eines vollständigen Entwurfs oder einer gesendeten Antwort; `undefined`, solange Variante oder
 * Begründung fehlen: Dann gibt es nichts zu senden.
 */
export function adrPreviewOf(
  item: FrameItem,
  words: InteractionMessages,
  values: ComposeValues | undefined = item.values
): string | undefined {
  const payload = item.compose && fieldPayloadOf(item.compose, values ?? {})
  if (!payload) return undefined
  const leaf = leafOf(item.compose ?? [], ADR_FIELDS.optionId)
  const chosen = leaf?.kind === 'single' ? leaf.options.find((option) => option.id === payload['optionId']) : undefined
  if (!chosen) return undefined
  const revisit = textOf(payload['revisit'])
  return words.listed([
    chosen.label,
    ...(chosen.description ? [words.adr.cost(chosen.description)] : []),
    words.field(words.fields.reason, textOf(payload['reason'])),
    words.field(words.fields.revisit, revisit || words.adr.revisitOpen),
    modelWord(item, words.adr)
  ])
}
