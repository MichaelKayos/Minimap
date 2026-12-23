/**
 * Fähigkeiten des Kerns, die ein Haupt-Teil anbietet, im Erweiterungs-Host (erweiterungen/35): Der Kern ruft über
 * `extension-host.capability`, der Host antwortet über `reply` wie beim eigenen Vertrag. Geprüft wird mit den
 * Schemas des Kerns (`checkedImpl`, `src/shared/capabilities/`), nicht mit denen des Bündels; der Hauptprozess prüft
 * die Antwort mit denselben noch einmal (`src/main/ipc/plugins/host-capabilities.ts`).
 *
 * Was nie den Code der Methode erreicht, antwortet `unavailable` als Ergebnis der Fähigkeit: ein Name, den das Manifest
 * der Instanz nicht nennt oder den nur der Kern anbietet (`userMayOffer`), eine Methode, die es nicht gibt, ein
 * Bündel ohne Umsetzung; scheitert der Start (`activate`), ist das `load-failed`. Ungültige Eingabe wird in
 * `checkedImpl` zu `unavailable`; ungültige Antwort und Wurf nach dem Start des Codes zu `unavailable` oder, bei einer
 * Methode, die schreibt, zu `writes.maybe`; nie zu einem Wurf. Der erste Aufruf startet die Instanz
 * (erweiterungen/19); vor ihrem Code sagt der Host, wem ein Absturz gälte (`enter`).
 *
 * Ohne Node und Electron.
 */
import type * as v from 'valibot'
import { checkedImpl } from '../shared/capabilities/checked'
import { userMayOffer } from '../shared/capabilities/names'
import type { callAnswer, extensionHost } from '../shared/contract/extension-host'

type Call = v.InferOutput<typeof extensionHost.capability.value>
type Answer = v.InferOutput<typeof callAnswer>

/** Eine bereitgelegte Instanz, so weit eine Fähigkeit sie braucht. */
interface Offering {
  /** `capabilities` aus ihrem Manifest, wie der Host es las. */
  readonly offers: readonly string[]
  /** Die Umsetzung der Fähigkeit `name` aus ihrem Bündel (`lazyExtension.part`). */
  part(name: string): Promise<{ readonly impl: unknown } | { readonly reason: string }>
  readonly log: { error(message: string): void }
}

interface Options {
  /** Die Instanz `key`, sobald alle bereitliegen; sonst `undefined`. */
  instance(key: string): Promise<Offering | undefined>
  /** Startet sie beim ersten Gebrauch (`hostActivation`); `false`, wenn sie nicht lädt oder hängt. */
  activate(key: string): Promise<boolean>
  enter(key: string): void
  reply(call: number, answer: Answer): void
}

const unavailable: Answer = { output: { reason: 'unavailable' } }

/** Nennt das Manifest der Instanz die Fähigkeit, und dürfen Nutzer sie anbieten? */
const offered = (offering: Offering | undefined, capability: Call['capability']): offering is Offering =>
  offering !== undefined && offering.offers.includes(capability) && userMayOffer(capability)

/** Die Methode der Umsetzung, geprüft mit den Schemas des Kerns; nur eigene Methoden der Seite, nicht `toString`. */
function methodOf(capability: Call['capability'], impl: unknown, method: string, log: Offering['log']) {
  const checked: Readonly<Record<string, unknown>> | undefined = checkedImpl(capability, 'main', impl, log)
  const run = checked && Object.hasOwn(checked, method) ? checked[method] : undefined
  return typeof run === 'function' ? (run as (input: unknown) => Promise<unknown>) : undefined
}

/** Beantwortet einen Aufruf `extension-host.capability`; wirft nie. */
export function capabilityAnswers(options: Options): (call: Call) => void {
  async function answer({ key, capability, method, input }: Call): Promise<Answer> {
    const offering = await options.instance(key)
    if (!offered(offering, capability)) return unavailable
    if (!(await options.activate(key))) return { reason: 'load-failed' }
    options.enter(key)
    // Auch abgeschaltet während des Aufrufs (`disposed`): Die Methode lief nicht, also `unavailable`, nicht `writes.maybe`.
    const part = await offering.part(capability)
    if ('reason' in part) return unavailable
    const run = methodOf(capability, part.impl, method, offering.log)
    return run ? { output: await run(input) } : unavailable
  }
  return (call) =>
    void answer(call)
      .catch((): Answer => ({ reason: 'failed' }))
      .then((answered) => options.reply(call.call, answered))
}
