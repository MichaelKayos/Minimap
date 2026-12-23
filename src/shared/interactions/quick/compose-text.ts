/**
 * Das Blatt „Text“ im Compose-Baum (agent-driven-interactions/43, 45): ein freier Text des Nutzers, etwa Auftrag,
 * Grenzen und Abnahme von `scope` oder Schritte, Erwartung und Ergebnis von `bug`. Mehrzeilig bis `TEXT_MAX`;
 * mit `singleLine` einzeilig, ohne Zeilenumbruch und bis `LINE_MAX` (etwa der Name in `handoff.owner`).
 * Als Entwurf passt jeder Text in seinen Grenzen, auch ein leerer (`textDraftFits`); als Antwort braucht ein
 * Pflichtblatt ein sichtbares Zeichen (`textFits`). Das Blatt selbst trimmt nicht: `scope` trimmt in seiner
 * Antwort, sources/bug/handoff geben den Text unverändert weiter. Gezeigt wird er nur als Text.
 *
 * Ohne Import aus `compose-tree.ts` (kein Kreis): Die Form bekommt das ID-Schema des Baums übergeben.
 */
import * as v from 'valibot'
import { filledText } from '../ids'

/** So lang ist ein Text höchstens, in Zeichen; einzeilig `LINE_MAX`. */
export const TEXT_MAX = 2_000
export const LINE_MAX = 200

/** Die Form des Blatts mit dem ID-Schema des Baums. */
export const textLeafSchema = <T extends v.GenericSchema<string, string>>(id: T) =>
  v.strictObject({
    kind: v.literal('text'),
    id,
    label: filledText(200),
    singleLine: v.exactOptional(v.boolean()),
    optional: v.exactOptional(v.boolean())
  })

interface TextLeaf {
  singleLine?: boolean
  optional?: boolean
}

const BREAK = /[\r\n]/

/** Ob ein Wert als Entwurf passt: ein Text in seinen Grenzen, auch leer; einzeilig ohne Umbruch. */
export const textDraftFits = (leaf: TextLeaf, value: unknown): boolean =>
  typeof value === 'string' &&
  value.length <= (leaf.singleLine ? LINE_MAX : TEXT_MAX) &&
  !(leaf.singleLine && BREAK.test(value))

/** Ob ein Wert als Antwort passt: wie im Entwurf, beim Pflichtblatt mit sichtbarem Zeichen. */
export const textFits = (leaf: TextLeaf, value: unknown): boolean =>
  textDraftFits(leaf, value) && (leaf.optional === true || /\S/.test(String(value)))
