/**
 * Das Blatt „API-Vergleich“ im Compose-Baum (agent-driven-interactions/54, komponenten.md „api“): ein Endpunkt mit
 * den vorgegebenen Änderungen, je Änderung Stand vorher und nachher als Text und die Verbraucher, die der Agent ihr
 * zuordnet. Der Wert ist der gewählte Migrationsweg: den bestehenden Vertrag erhalten, eine neue Version einführen
 * oder die Änderungen vertagen. Es gibt keine Vorauswahl.
 *
 * Das Blatt zeigt nur und entscheidet nichts über Verträglichkeit: Minimap deutet die Texte nicht und leitet aus
 * einer leeren Verbraucherliste keine Verträglichkeit ab (unbekannte Verbraucher sind kein Nachweis). Der Vertrag
 * bleibt, wie er ist; kein Endpunkt wird aufgerufen.
 *
 * Grenzen nach der Spezifikation (`quick.mjs`): Endpunkt und Texte bis 2000 Zeichen, 1 bis 50 Änderungen, je
 * Änderung 0 bis 50 Verbraucher. Ohne Import aus `compose-tree.ts` (kein Kreis): Die Form bekommt das ID-Schema des
 * Baums übergeben.
 */
import * as v from 'valibot'
import { filledText, localIdSchema } from '../ids'

/** Die Migrationswege, wie sie in der Antwort stehen, in der Reihenfolge der Bedienung. */
export const API_POLICIES = ['preserve', 'version', 'defer'] as const
type ApiPolicy = (typeof API_POLICIES)[number]

/** So viele Änderungen und so viele Verbraucher je Änderung nimmt ein Inhalt höchstens. */
const API_LIMITS = { changes: 50, clients: 50, text: 2_000 } as const

const apiText = filledText(API_LIMITS.text)

/** Der Endpunkt, wie Inhalt und Blatt ihn tragen: nur Text, nie ein Ziel zum Aufrufen. */
export const apiEndpointSchema = apiText

/** Die Änderungen, wie Inhalt und Blatt sie tragen. */
export const apiChangesSchema = v.pipe(
  v.array(
    v.strictObject({
      id: localIdSchema,
      before: apiText,
      after: apiText,
      clients: v.pipe(v.array(apiText), v.maxLength(API_LIMITS.clients))
    })
  ),
  v.minLength(1),
  v.maxLength(API_LIMITS.changes)
)

/** Das Blatt mit dem ID-Schema des Baums. */
export const apiLeafSchema = <T extends v.GenericSchema<string, string>>(id: T) =>
  v.strictObject({
    kind: v.literal('api'),
    id,
    label: filledText(200),
    endpoint: apiEndpointSchema,
    changes: apiChangesSchema,
    optional: v.exactOptional(v.boolean())
  })

/** Ob ein Wert ein Migrationsweg ist; als Entwurf und als Antwort dasselbe. */
export const apiFits = (value: unknown): value is ApiPolicy => API_POLICIES.some((policy) => policy === value)
