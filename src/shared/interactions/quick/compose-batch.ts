/**
 * Das Blatt „Sammelreview“ im Compose-Baum (agent-driven-interactions/44, specs/mcp/README.md „Vorschläge prüfen“):
 * Vorschläge mit ID und Text; der Nutzer ordnet jeden einzeln ein: übernehmen, zurückstellen oder verwerfen. Die
 * Entscheidung ist eine Absicht für den Agenten; kein Eintrag schreibt Dateien oder gibt etwas frei.
 *
 * Der Wert ist eine Liste in der Reihenfolge der Vorschläge des Agenten, je Vorschlag `accept`, `defer`, `reject`
 * oder im Entwurf `open` (Werte im Entwurf sind Text, Zahl oder eine Liste lokaler IDs, `composeValuesSchema`).
 * Zugeordnet wird über die Stelle im Inhalt, also über die ID; wie die Oberfläche die Vorschläge zeigt, ändert
 * nichts daran. Als Entwurf passt auch ein offener Vorschlag, als Antwort keiner.
 *
 * Grenzen nach der Spezifikation (`quick.mjs`): bis 50 Vorschläge, Texte bis 2000 Zeichen.
 * Ohne Import aus `compose-tree.ts` (kein Kreis): Die Form bekommt das ID-Schema des Baums übergeben.
 */
import * as v from 'valibot'
import { filledText, localIdSchema } from '../ids'

/** Die Entscheidungen je Vorschlag, wie sie in der Antwort stehen. */
export const BATCH_ACTIONS = ['accept', 'defer', 'reject'] as const
export type BatchAction = (typeof BATCH_ACTIONS)[number]

/** Ein Vorschlag ohne Entscheidung; nur im Entwurf. */
export const BATCH_OPEN = 'open'
type BatchEntry = BatchAction | typeof BATCH_OPEN

/** Die Vorschläge, wie Inhalt und Blatt sie tragen. */
export const batchItemsSchema = v.pipe(
  v.array(v.strictObject({ id: localIdSchema, label: filledText(2_000) })),
  v.minLength(1),
  v.maxLength(50)
)

/** Das Blatt mit dem ID-Schema des Baums. */
export const batchLeafSchema = <T extends v.GenericSchema<string, string>>(id: T) =>
  v.strictObject({
    kind: v.literal('batch'),
    id,
    label: filledText(200),
    items: batchItemsSchema,
    optional: v.exactOptional(v.boolean())
  })

interface BatchShape {
  items: readonly { id: string }[]
}

const isEntry = (value: unknown): value is BatchEntry =>
  value === BATCH_OPEN || BATCH_ACTIONS.some((action) => action === value)

/** Ob ein Wert als Entwurf passt: je Vorschlag eine Entscheidung oder `open`, nicht mehr und nicht weniger. */
export const batchDraftFits = (leaf: BatchShape, value: unknown): value is BatchEntry[] =>
  Array.isArray(value) && value.length === leaf.items.length && value.every(isEntry)

/** Ob ein Wert als Antwort passt: je Vorschlag genau eine Entscheidung, keiner offen. */
export const batchFits = (leaf: BatchShape, value: unknown): boolean =>
  batchDraftFits(leaf, value) && !value.includes(BATCH_OPEN)

/** Die Entscheidungen in der Reihenfolge der Vorschläge; ohne passenden Wert ist jeder offen. */
export const batchActionsOf = (leaf: BatchShape, value: unknown): BatchEntry[] =>
  batchDraftFits(leaf, value) ? [...value] : leaf.items.map(() => BATCH_OPEN)

/** Der Wert, nachdem der Nutzer einen Vorschlag einordnet; `undefined` bei einer fremden ID. */
export function withAction(leaf: BatchShape, value: unknown, itemId: string, action: BatchAction) {
  const at = leaf.items.findIndex((item) => item.id === itemId)
  if (at < 0) return undefined
  return batchActionsOf(leaf, value).map((entry, index) => (index === at ? action : entry))
}
