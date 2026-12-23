/**
 * Nimmt die Zustellung einer Umgebung wieder auf (agent-driven-interactions/08,
 * Q28): für jeden unbestätigten Auftrag ohne offenes Warten der nächste
 * Schritt nach `deliveryStep`. Aktiv nur über den Port; ein neuer Lauf je
 * Session höchstens einmal je Aufruf und nur mit Erlaubnis. Was bleibt, ist
 * ausstehend und steht in `deliveries` des Controllers. Wirft nie: Ein Fehler
 * des Ports steht im Protokoll, der Auftrag bleibt ausstehend.
 */
import type { SessionId } from '../../shared/brands'
import { deliveryStep, type DeliveryStep, type OutstandingDelivery } from '../../shared/interactions/delivery'
import { NO_REACH, type InteractionReach } from '../ports/interaction-reach'
import type { Logger } from '../ports/logger'

interface DeliveryResumeParts {
  /** Die unbestätigten Aufträge der Umgebung (`StoredController.deliveries`). */
  deliveries(environmentId: string): readonly OutstandingDelivery[]
  reach: InteractionReach
  log: Pick<Logger, 'error'>
}

interface Resumed {
  delivery: OutstandingDelivery
  step: DeliveryStep
}

export function createDeliveryResume({ deliveries, reach, log }: DeliveryResumeParts) {
  const failed = (what: string) => (error: unknown) => {
    log.error(what, error)
    return false
  }

  async function resume(environmentId: string): Promise<Resumed[]> {
    const started = new Set<SessionId>()
    const done: Resumed[] = []
    for (const delivery of deliveries(environmentId)) {
      const { sessionId } = delivery
      const canPush = reach.push !== undefined
      const permitsRun = !started.has(sessionId) && reach.permitsRun(environmentId, sessionId)
      const step = started.has(sessionId) ? 'none' : deliveryStep(delivery.status, { canPush, permitsRun })
      done.push({ delivery, step })
      if (step === 'push') await reach.push?.(environmentId, delivery).catch(failed('Antwort aktiv zustellen'))
      if (step !== 'start-run') continue
      started.add(sessionId)
      await reach.startRun(environmentId, sessionId).catch(failed('Lauf für eine Antwort starten'))
    }
    return done
  }

  return { resume }
}

/**
 * Nimmt die Zustellung bei jeder Änderung einer Umgebung wieder auf. Solange die App keine Reichweite hat
 * (`NO_REACH`), bliebe jeder Schritt ausstehend: Dann meldet sie keinen Abonnenten an und liest nichts (I11).
 */
export function followDeliveries(
  parts: DeliveryResumeParts & { onChange(listener: (environmentId: string) => void): () => void }
): () => void {
  if (parts.reach === NO_REACH) return () => {}
  const { resume } = createDeliveryResume(parts)
  return parts.onChange((environmentId) => void resume(environmentId))
}
