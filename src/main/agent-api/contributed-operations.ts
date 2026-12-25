/**
 * Die Operationen der Kern-Erweiterungen im Hauptprozess (agenten-zugriff/24, ADR 0047): Welche es gibt, steht im
 * Katalog; hier melden laufende Erweiterungen ihre Handler an (`switchMainPlugins`) und ab, wenn sie enden. Das Tor
 * fragt `handlerFor`: Ohne Antwort ist die Erweiterung aus, global oder für diese Umgebung (`extension-off`).
 *
 * `onChange` meldet jede Änderung, nach der ein Aufrufer andere Operationen sehen kann; wer zuhört, vergleicht selbst.
 */
import { operationsOf } from '../../shared/agent-api/catalog'
import type { OperationCatalog } from '../../shared/agent-api/define-operation'
import type { AbsolutePath } from '../../shared/brands'
import { corePluginsWithContract } from '../../shared/plugins/contracts'
import type { Disposable } from '../ports/disposable'
import type { OperationHandler } from './gate'

/** Was eine laufende Erweiterung anmeldet. */
export interface OperationOffer {
  /** Je Kennung ihr Handler. */
  readonly handlers: Readonly<Record<string, OperationHandler>>
  /** Ist sie für diese Umgebung an? Ohne: für jede, solange sie läuft. */
  enabled?(environment: AbsolutePath): boolean
  /** Meldet, dass `enabled` jetzt anders antworten kann. */
  onChange?(listener: () => void): Disposable
  /** Was die Anweisung des Servers `minimap` in dieser Umgebung über sie sagt; ohne nichts. */
  instructions?(environment: AbsolutePath): string | undefined
}

export interface ContributedOperations {
  /** Alle, auch die ausgeschalteter Erweiterungen. */
  readonly operations: OperationCatalog
  add(offer: OperationOffer): Disposable
  /** Der Handler, wenn die Erweiterung läuft und für `environment` an ist; ohne Umgebung zählt nur, ob sie läuft. */
  handlerFor(operation: string, environment?: AbsolutePath): OperationHandler | undefined
  onChange(listener: () => void): Disposable
  /** Die Sätze der für `environment` eingeschalteten Erweiterungen, die eine der Operationen `ids` anbieten. */
  instructionsFor(environment: AbsolutePath, ids: readonly string[]): string[]
}

export function createContributedOperations(
  operations: OperationCatalog = operationsOf(corePluginsWithContract)
): ContributedOperations {
  const offers = new Set<OperationOffer>()
  const listeners = new Set<() => void>()
  const changed = (): void => {
    for (const listener of [...listeners]) listener()
  }
  return {
    operations,
    add(offer) {
      offers.add(offer)
      const watched = offer.onChange?.(changed)
      changed()
      return {
        dispose() {
          if (!offers.delete(offer)) return
          watched?.dispose()
          changed()
        }
      }
    },
    handlerFor(operation, environment) {
      const offer = [...offers].find(({ handlers }) => Object.hasOwn(handlers, operation))
      if (environment !== undefined && offer?.enabled?.(environment) === false) return undefined
      return offer?.handlers[operation]
    },
    instructionsFor: (environment, ids) =>
      [...offers].flatMap((offer) => {
        const seen = ids.some((id) => Object.hasOwn(offer.handlers, id)) && offer.enabled?.(environment) !== false
        const text = seen ? offer.instructions?.(environment) : undefined
        return text ? [text] : []
      }),
    onChange(listener) {
      // Je Anmeldung ein eigener Eintrag, auch für dieselbe Funktion.
      const entry = () => listener()
      listeners.add(entry)
      return { dispose: () => void listeners.delete(entry) }
    }
  }
}
