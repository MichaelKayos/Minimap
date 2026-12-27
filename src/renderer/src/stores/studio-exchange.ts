import { defineStore } from 'pinia'
import * as v from 'valibot'
import { ref } from 'vue'
import { interactionIdSchema, requestKeySchema, type InteractionId } from '../../../shared/interactions/ids'
import type { StudioExchangeReason } from '../../../shared/interactions/studio-exchange'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import { usePluginSlotsStore } from './plugin-slots'

/** Die Absicht eines Dialogs „Zur Entscheidung stellen“: ein Prototyp und ein Schlüssel für genau eine Anlage. */
interface Offering {
  prototypeId: string
  requestKey: v.InferOutput<typeof requestKeySchema>
}

/**
 * Der Austausch mit dem Studio im Fenster (agent-driven-interactions/20): eine gewählte Fassung einer Frage als
 * Prototyp öffnen und den Stand eines Prototyps zur Entscheidung stellen. Beides nur auf Klick; was zum Fenster
 * gehört, prüft der Hauptprozess.
 */
export const useStudioExchangeStore = defineStore('studio-exchange', () => {
  const offering = ref<Offering>()
  const busy = ref(false)
  const problem = ref<StudioExchangeReason>()
  /** Die neue Frage nach einer gelungenen Anlage. */
  const offered = ref<string>()

  /** Kopiert die Fassung ins Studio und öffnet den neuen Prototyp; sonst der Grund. */
  async function toStudio(interactionId: string, version: number): Promise<StudioExchangeReason | undefined> {
    try {
      const slots = usePluginSlotsStore()
      const frame = slots.studioFrame
      if (!frame) return 'unsupported'
      const id = v.parse(interactionIdSchema, interactionId)
      const result = await api.studioExchange.toStudio({ interactionId: id, version })
      if ('reason' in result) return result.reason
      if (slots.studioFrame !== frame) return 'unsupported'
      frame.reveal(result.prototypeId, result.source)
      return undefined
    } catch (error) {
      reportError('Fassung ins Studio', error)
      return 'failed'
    }
  }

  /**
   * Legt nach „Übergeben“ die Designregeln einer beantworteten Stilauswahl als neuen Prototyp ohne Quelle an
   * (Ticket 48); den Text baut der Hauptprozess aus der gesendeten Antwort.
   */
  function rulesToStudio(interactionId: InteractionId, version: number) {
    return api.styleRules.toStudio({ interactionId, version, confirmed: true })
  }

  /** Öffnet den Dialog für einen Prototyp; der Schlüssel gilt für diesen Dialog. */
  function showOffer(prototypeId: string): void {
    const requestKey = v.parse(requestKeySchema, `studio-${crypto.randomUUID()}`)
    offering.value = { prototypeId, requestKey }
    problem.value = undefined
    offered.value = undefined
  }

  async function offer(): Promise<void> {
    const intent = offering.value
    if (!intent || busy.value) return
    busy.value = true
    problem.value = undefined
    try {
      const result = await api.studioExchange.offer({ prototypeId: intent.prototypeId, requestKey: intent.requestKey })
      if ('reason' in result) problem.value = result.reason
      else offered.value = result.interactionId
    } catch (error) {
      reportError('Studio-Stand zur Entscheidung', error)
      problem.value = 'failed'
    } finally {
      busy.value = false
    }
  }

  function closeOffer(): void {
    if (!busy.value) offering.value = undefined
  }

  return { offering, busy, problem, offered, toStudio, rulesToStudio, showOffer, offer, closeOffer }
})
