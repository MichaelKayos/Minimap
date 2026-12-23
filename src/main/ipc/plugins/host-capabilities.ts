/**
 * Stellvertreter im Hauptprozess für Fähigkeiten, die Haupt-Teile von Nutzer-Erweiterungen im Erweiterungs-Host
 * anbieten (erweiterungen/35, Q12). Für den Kern ist ein Stellvertreter ein Anbieter wie jeder andere im Register
 * (`./capabilities.ts`): Er steht hinter den Kern-Erweiterungen und wird angemeldet, solange eine Instanz der
 * Erweiterung im Host laufen soll (`onParts`); aus, fehlgeschlagen, abgestürzt oder Ordner zu nimmt ihn ohne Neustart
 * heraus. Unter Nutzer-Erweiterungen gilt die Folge des Registers (`order`, wie im Fenster), nicht die Startfolge des
 * Hosts: Je Aufruf antwortet die erste Erweiterung der Folge, die für die Umgebung eine laufende Instanz hat. So stimmt
 * „steht zurück“ im Fenster eines Ordners mit dem Hauptprozess überein.
 *
 * Angemeldet wird nur, was das Manifest nennt, das der Kern las (`MainPart.manifest`), nie etwas, das der Host-Prozess
 * schickt, und nur, was Nutzer anbieten dürfen (`userMayOffer`, Seite `main`).
 *
 * Je Aufruf: Eingabe mit dem Schema der Fähigkeit prüfen (ungültig geht nicht hinaus), die Instanz nach Q16 wählen
 * (`keyOf` mit dem Feld `environment` der Eingabe: Nutzerdaten vor Ordner, aus einem Ordner nur die vertraute
 * Instanz dieser Umgebung), an den Host geben und die Antwort mit demselben Schema prüfen (`checkedAnswer`; ungültig
 * ist bei einer Methode, die schreibt, `writes.maybe`).
 * Erreichte der Aufruf den Host nie (`not-sent`), ist das `unavailable`: Der Kern verhält sich wie ohne Anbieter.
 * Lief danach die Frist ab oder stürzte der Host (`timeout`, `not-running`), liefert eine Methode, die schreibt, ihren
 * Grund für „vielleicht“ (`writes.maybe`), damit nichts doppelt kommt; eine, die nur liest, `unavailable`.
 */
import * as v from 'valibot'
import type { AbsolutePath } from '../../../shared/brands'
import { capabilities as catalog, type HostCapabilityName, type ImplOf } from '../../../shared/capabilities'
import { checkedAnswer } from '../../../shared/capabilities/checked'
import type { CapabilitySpec, MethodSpec } from '../../../shared/capabilities/define'
import { isCapabilityName, userMayOffer } from '../../../shared/capabilities/names'
import { isRecord } from '../../../shared/util/as-object'
import type { Disposable } from '../../ports/disposable'
import type { Logger } from '../../ports/logger'
import type { Capabilities } from './capabilities'
import type { ExtensionHost } from './extension-host'
import type { MainPart } from './user-extensions'

interface Options {
  capabilities: Pick<Capabilities, 'add'>
  host: Pick<ExtensionHost, 'callCapability' | 'onParts'>
  /** Die Instanz, die für `environment` antwortet (`UserExtensions.keyOf`). */
  keyOf(id: string, environment?: AbsolutePath): string | undefined
  /**
   * Die Nutzer-Erweiterungen in der Folge des Registers (Nutzerdaten, dann Ordner; `UserExtensions.readyManifests`),
   * dieselbe Folge, mit der das Fenster „steht zurück“ rechnet.
   */
  order(): readonly string[]
  /** Sicht des Zielfensters vor dem Zusammenfassen gleicher Kennungen. */
  shownManifests(environment?: AbsolutePath): readonly { id: string }[]
  log: Pick<Logger, 'error'>
  /** Die Erklärungen der Fähigkeiten; ohne Angabe der Katalog des Kerns. */
  specs?: Readonly<Record<string, CapabilitySpec>> | undefined
}

const unavailable = { reason: 'unavailable' } as const

/** Die Umgebung, für die ein Aufruf gilt: das Feld `environment` der Eingabe, wenn es eines gibt. */
const environmentOf = (input: unknown): AbsolutePath | undefined =>
  isRecord(input) && typeof input['environment'] === 'string' ? (input['environment'] as AbsolutePath) : undefined

export function hostCapabilities(options: Options): Disposable {
  const { host } = options
  /** Ins Protokoll nur Fähigkeit, Methode und Art, nie Inhalt. */
  const log = { error: (message: string) => options.log.error('Fähigkeit im Erweiterungs-Host', message) }
  const specs: Readonly<Record<string, CapabilitySpec>> = options.specs ?? catalog

  const offerable = (name: string): name is HostCapabilityName =>
    isCapabilityName(name) && userMayOffer(name) && specs[name]?.main !== undefined

  let running: readonly MainPart[] = []
  const offers = (part: MainPart, name: string) => part.manifest.capabilities.includes(name)

  /** Die laufenden Erweiterungen, die `name` anbieten, in der Folge des Registers; unbekannte dahinter. */
  function providersOf(name: string): string[] {
    const offering = new Set(running.filter((part) => offers(part, name)).map(({ id }) => id))
    const known = [...new Set(options.order())]
    return [...known.filter((id) => offering.has(id)), ...[...offering].filter((id) => !known.includes(id))]
  }

  /** Die Instanz für `environment`: von der ersten Erweiterung der Folge, die dort eine laufende Instanz hat (Q16). */
  function instanceFor(name: string, environment: AbsolutePath | undefined): string | undefined {
    for (const { id } of options.shownManifests(environment)) {
      const key = options.keyOf(id, environment)
      if (key !== undefined && running.some((part) => part.id === id && part.key === key && offers(part, name)))
        return key
    }
    return undefined
  }

  async function called(name: HostCapabilityName, method: string, spec: MethodSpec, input: unknown) {
    const where = `${name}.${method}`
    const accepted = v.safeParse(spec.input, input)
    if (!accepted.success) {
      log.error(`${where}: ungültige Eingabe`)
      return unavailable
    }
    const key = instanceFor(name, environmentOf(accepted.output))
    if (key === undefined) return unavailable
    const answer = await host.callCapability(key, name, method, accepted.output)
    if ('output' in answer) return checkedAnswer(where, spec, answer.output, log)
    if (answer.reason !== 'not-sent') log.error(`${where}: ${answer.reason} (${key})`)
    const afterSending = answer.reason === 'timeout' || answer.reason === 'not-running'
    return afterSending && spec.writes ? { reason: spec.writes.maybe } : unavailable
  }

  /** Je Methode der Seite `main` eine Funktion, die je Aufruf die Instanz wählt und über den Host ruft. */
  const proxy = (name: HostCapabilityName) =>
    Object.fromEntries(
      Object.entries(specs[name]?.main?.methods ?? {}).map(([method, spec]) => [
        method,
        (input?: unknown) => called(name, method, spec, input)
      ])
    ) as ImplOf<HostCapabilityName, 'main'>

  let added: Disposable[] = []
  /**
   * Meldet neu an: je Fähigkeit ein Stellvertreter, unter der ersten Erweiterung der Folge, die sie anbietet (für das
   * Register zählt nur, dass sie hinter dem Kern steht). Welche Instanz antwortet, wählt er je Aufruf.
   */
  function offer(parts: readonly MainPart[]): void {
    running = parts
    for (const one of added) one.dispose()
    added = []
    const names = new Set(parts.flatMap(({ manifest }) => manifest.capabilities).filter(offerable))
    for (const name of names) {
      const [first] = providersOf(name)
      if (first !== undefined) added.push(options.capabilities.add(first, name, proxy(name)))
    }
  }

  const listening = host.onParts(offer)
  return {
    dispose() {
      listening.dispose()
      offer([])
    }
  }
}
