import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { canonicalJson } from '../../../shared/interactions/canonical-json'
import type { FrameAction } from '../../../shared/interactions/custom-page'
import type { FrameItem } from '../../../shared/interactions/frame'
import type { InteractionRefusalReason } from '../../../shared/contract/interactions'
import type { Failure } from '../../../shared/failure'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { readableFailure } from '../errors/readable-error'
import { reportError } from '../errors/report-error'
import { awaitsUser, type SendProblem } from '../interactions/frame-words'

/**
 * Die Fragen der Custom-Seiten in der Umgebung dieses Fensters
 * (agent-driven-interactions/04): ihr Stand aus dem Hauptprozess, neu gelesen
 * bei jedem `interactions.changed` (auch einer Frage aus einem Worktree; welche
 * Fragen zum Fenster gehören, entscheidet der Hauptprozess). Eine Aktion bekommt ihre
 * `eventId` einmal; scheitert die Anfrage, nimmt der nächste Versuch derselben
 * Aktion dieselbe ID, damit ein zweiter Klick nie ein zweites Ereignis ergibt.
 */
export const useInteractionsStore = defineStore('interactions', () => {
  const items = shallowRef<FrameItem[]>([])
  /** Welche Frage gerade sendet; solange ist jede Aktion an ihr aus. */
  const sending = ref<string>()
  /** Der Grund des letzten gescheiterten Versands je Frage. */
  const problems = ref<Record<string, SendProblem>>({})
  /** Die ID je Frage, Fassung, Aktion und Text, bis die Aktion angekommen ist. */
  const pendingIds = new Map<string, string>()

  /** Wie viele Fragen auf den Nutzer warten; abgegebene Antworten zählen nicht (bedienung.md). */
  const open = computed(() => items.value.filter(awaitsUser).length)

  /** Liest neu; scheitert das, bleibt der letzte Stand stehen, und der Fehler steht im Protokoll. */
  async function refresh(): Promise<void> {
    try {
      items.value = await api.interactions.items()
    } catch (error) {
      reportError('Entscheidungen lesen', error)
    }
  }

  /** Folgt den Fragen der Umgebung, solange die Umgebung steht (`useEnvironmentFollowers`). */
  const follow = followOnce(() => {
    const stop = api.interactions.onChanged(() => void refresh())
    void refresh()
    return [stop]
  })

  /** Öffnet den Gast einer Frage in diesem Fenster; scheitert die Anfrage, kommt der Fehler mit seiner Art. */
  const openGuest = (
    interactionId: string
  ): Promise<{ tabId: string } | { reason: InteractionRefusalReason } | Failure> =>
    api.interactions.open({ interactionId }).catch((error: unknown) => readableFailure(error))

  /** Der Rahmen schließt: Der Gast endet, die lokale Auswahl bleibt. */
  const closeGuest = (interactionId: string): void => api.interactions.close({ interactionId })

  /** Senden, Ablehnen oder eigene Antwort für die gezeigte Fassung; `send` nimmt die Auswahl der Vorschau mit. */
  function act(item: FrameItem, action: FrameAction, text?: string): Promise<boolean> {
    const optionId = action === 'send' ? item.draft : undefined
    return run(item, [action, text ?? null, optionId ?? null], (eventId) =>
      api.interactions.send({
        interactionId: item.interactionId,
        action,
        version: item.version,
        eventId,
        ...(optionId !== undefined && { optionId }),
        ...(text !== undefined && { text })
      })
    )
  }

  /**
   * Bestätigt die Folgeaktion, die der Gast vorschlug, mit genau den gezeigten Daten; erst das sendet sie.
   * Andere Daten sind eine neue Aktion mit eigener `eventId`.
   */
  function confirm(item: FrameItem): Promise<boolean> {
    if (item.proposal === undefined) return Promise.resolve(false)
    const { action, data } = item.proposal
    return run(item, ['request', action, canonicalJson(data)], (eventId) =>
      api.interactions.confirmRequest({
        interactionId: item.interactionId,
        version: item.version,
        eventId,
        action,
        data
      })
    )
  }

  /**
   * Eine Aktion an einer Frage, höchstens eine zugleich je Frage. `parts` unterscheidet die Aktionen:
   * Ein anderer Text oder eine andere Auswahl ist eine neue Aktion, denn dieselbe `eventId` mit anderem
   * Inhalt wiese der Hauptprozess als `conflict` ab.
   */
  async function run(
    item: FrameItem,
    parts: readonly (string | null)[],
    call: (eventId: string) => Promise<FrameItem | { reason: InteractionRefusalReason }>
  ): Promise<boolean> {
    if (sending.value === item.interactionId) return false
    const key = JSON.stringify([item.interactionId, item.version, ...parts])
    const eventId = pendingIds.get(key) ?? crypto.randomUUID()
    pendingIds.set(key, eventId)
    sending.value = item.interactionId
    forget(item.interactionId)
    try {
      const result = await call(eventId)
      if ('reason' in result) {
        problems.value = { ...problems.value, [item.interactionId]: result.reason }
        // Abgelaufen oder überholt: Der neue Stand zeigt Zustand und aktuelle Auswahl.
        if (result.reason === 'expired' || result.reason === 'conflict') void refresh()
        return false
      }
      pendingIds.delete(key)
      items.value = items.value.map((each) => (each.interactionId === result.interactionId ? result : each))
      return true
    } catch (error) {
      problems.value = { ...problems.value, [item.interactionId]: readableFailure(error) }
      return false
    } finally {
      sending.value = undefined
    }
  }

  /** Vergisst den Grund des letzten gescheiterten Versands einer Frage. */
  function forget(interactionId: string): void {
    const { [interactionId]: _old, ...rest } = problems.value
    problems.value = rest
  }

  return { items, open, sending, problems, follow, refresh, openGuest, closeGuest, act, confirm, forget }
})
