/**
 * `defineEvents` (architecture/124, ADR 0033): Eine Erweiterung erklärt ihre Ereignisse mit kurzen Namen; den Bereich
 * setzt `defineEvents` aus ihrer Kennung davor. Die Felder der Nutzlast sind dieselben wie im Manifest einer
 * Nutzer-Erweiterung (`events` in `extension.json`, erweiterungen/16): `{ type: 'id' }` für eine Kennung (eine Zeile
 * ohne Steuerzeichen) oder `{ type: 'choice', options }` für ein Wort einer Auswahl (Q31). So ergibt dieselbe
 * Erklärung für eine Kern-Erweiterung (`events: defineEvents('inbox', { … })` in `definePlugin`) und für ein Manifest
 * (`manifestEvents` in `extension-api/manifest-events.ts`, Bereich `ext.<id>`) dieselben Einträge des Katalogs.
 *
 * Eine Kern-Erweiterung, die eine Kennung mit Marke braucht (`environment`), nimmt `coreEvent()` mit ihrem Schema.
 */
import * as v from 'valibot'
import { coreEvent, payloadWord, type CoreEventEntry } from './define'

/** Ein Feld der Nutzlast: eine Kennung oder ein Wort einer Auswahl, wie im Manifest. */
type EventField =
  | { readonly type: 'id' }
  | { readonly type: 'choice'; readonly options: readonly [string, ...string[]] }

/**
 * Ein Ereignis: ein englischer Satz, was geschah (erweiterungen/20), die Felder seiner Nutzlast und eine Nutzlast als
 * Beispiel (architecture/126). Ohne Beispiel nimmt `defineEvents` je Kennung `example-<feld>` und je Auswahl ihr
 * erstes Wort; so hat auch ein Ereignis aus einem Manifest eines, ohne dass `extension.json` es nennen muss.
 */
export interface EventSpec {
  readonly summary: string
  readonly payload?: Readonly<Record<string, EventField>>
  readonly example?: Readonly<Record<string, string>>
}

/** Der Wert eines Felds: Text für eine Kennung, die Wörter für eine Auswahl. */
type FieldValue<F> = F extends { readonly type: 'choice'; readonly options: readonly (infer O)[] } ? O : string

/** Die Nutzlast aus den Feldern; ohne Felder ein leeres Objekt. */
type PayloadFrom<F> = [F] extends [Readonly<Record<string, EventField>>]
  ? { -readonly [K in keyof F]: FieldValue<F[K]> }
  : Record<never, never>

/** Je kurzem Namen sein Eintrag, mit dem vollen Namen `<bereich>.<name>`. */
type EntriesOf<Area extends string, S extends Readonly<Record<string, EventSpec>>> = {
  [K in keyof S & string]: CoreEventEntry<`${Area}.${K}`, PayloadFrom<S[K]['payload']>>
}[keyof S & string]

/**
 * Eine Kennung in der Nutzlast. Die Marke `EventWord` sagt dem Lint-Test des Katalogs, dass der Text eine Kennung ist
 * (`tests/lint/ereignisse-des-kerns.test.ts`); im Typ bleibt er Text, Autoren schreiben `'abc'`.
 */
const eventWord = v.pipe(payloadWord, v.brand('EventWord')) as unknown as v.GenericSchema<unknown, string>

function fieldSchema(field: EventField): v.GenericSchema<unknown, string> {
  return field.type === 'id' ? eventWord : v.picklist(field.options)
}

/** Das Beispiel aus den Feldern, wenn die Erklärung keines nennt. */
function exampleOf(payload: EventSpec['payload']): Record<string, string> {
  return Object.fromEntries(
    Object.entries(payload ?? {}).map(([field, kind]) => [
      field,
      kind.type === 'choice' ? kind.options[0] : `example-${field}`
    ])
  )
}

/** Die Einträge des Katalogs für die Ereignisse `specs` im Bereich `area` (die Kennung der Erweiterung). */
export function defineEvents<const Area extends string, const S extends Readonly<Record<string, EventSpec>>>(
  area: Area,
  specs: S
): EntriesOf<Area, S>[] {
  return Object.entries(specs).map(([name, spec]) =>
    coreEvent(
      `${area}.${name}`,
      spec.summary,
      Object.fromEntries(Object.entries(spec.payload ?? {}).map(([field, kind]) => [field, fieldSchema(kind)])),
      spec.example ?? exampleOf(spec.payload)
    )
  ) as EntriesOf<Area, S>[]
}
