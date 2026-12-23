/**
 * Das Blatt „Vergleich“ im Compose-Baum (agent-driven-interactions/36, Q14, Q55): genau zwei Fassungen als reiner
 * Text, etwa zwei Varianten einer Navigation oder zwei Stände eines Abschnitts. Die App zeigt sie nebeneinander,
 * untereinander oder als Diff; der Nutzer wählt eine. Die Antwort ist die ID der gewählten Fassung, wie bei der
 * Auswahl. Der Text bleibt Text: kein HTML, kein Pfad, kein Code, der läuft.
 *
 * Die Form entsteht als Fabrik, damit `compose-tree.ts` seine ID- und Beschriftungsregeln hineingibt, ohne dass
 * dieses Modul den Baum importiert (kein Kreis beim Laden).
 */
import * as v from 'valibot'
import { localIdSchema } from '../ids'
import { breach, type Refusal } from '../reasons'
import { firstRepeat } from './choice'

/** So lang darf der Text einer Fassung höchstens sein. */
export const COMPARE_TEXT_LIMIT = 20_000

const version = (label: v.GenericSchema<string>) =>
  v.strictObject({
    id: localIdSchema,
    label,
    text: v.pipe(v.string(), v.nonEmpty(), v.maxLength(COMPARE_TEXT_LIMIT))
  })

/** Die Form des Blatts mit den Regeln des Baums für ID, Beschriftung und `optional`. */
export const compareLeafOf = <I extends v.GenericSchema<string>, L extends v.GenericSchema<string>>(
  id: I,
  label: L,
  optional: v.ExactOptionalSchema<v.BooleanSchema<undefined>, undefined>
) =>
  v.strictObject({
    kind: v.literal('compare'),
    id,
    label,
    versions: v.pipe(v.array(version(label)), v.minLength(2), v.maxLength(2)),
    recommendedId: v.exactOptional(localIdSchema),
    optional
  })

/** Was ein gelesenes Blatt mindestens trägt, für Fachregel und Wertprüfung. */
interface CompareShape {
  versions: readonly { id: string }[]
  recommendedId?: string
}

/** Die Fachregel, die ein Vergleich bricht: zweimal dieselbe Fassungs-ID oder eine fremde Empfehlung. */
export function compareProblem(leaf: CompareShape, path: string): Refusal<'invalid_input'> | undefined {
  const twice = firstRepeat(leaf.versions.map((entry) => entry.id))
  if (twice !== undefined) return breach(`${path}/versions/${twice}/id`, 'unique_ids')
  if (leaf.recommendedId !== undefined && !compareFits(leaf, leaf.recommendedId))
    return breach(`${path}/recommendedId`, 'known_option')
  return undefined
}

/** Ob ein Wert eine der beiden Fassungen nennt. */
export const compareFits = (leaf: CompareShape, value: unknown): boolean =>
  leaf.versions.some((entry) => entry.id === value)
