/**
 * Prüfung und Auftrag einer Architekturansicht im App-Rahmen (agent-driven-interactions/52), nach dem Muster des
 * Folgeauftrags aus einem Bericht (`use-report-ticket.ts`): Die Prüfung liest Belege und Hinweise der gezeigten
 * Fassung; Auswahl, Anmerkungen und Text bleiben lokal. „Auftrag prüfen“ holt die Vorschau, „Abbrechen“ verwirft sie
 * ohne Anfrage, „Auftrag senden“ schickt genau die gezeigte Auswahl. Ändert sich Auswahl, Text oder Sicht, während
 * die Vorschau offen ist, geht sie zu. Dieselbe Auswahl behält ihre `eventId`, bis sie angekommen ist.
 */
import { computed, ref, shallowRef, watch } from 'vue'
import type { INTERACTION_REASONS } from '../../../shared/interactions/reasons'
import type { FrameItem } from '../../../shared/interactions/frame'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import { useInteractionArchitectureStore } from '../stores/interaction-architecture'

type Review = Exclude<Awaited<ReturnType<typeof api.interactionArchitecture.review>>, { reason: string }>
type Preview = Exclude<Awaited<ReturnType<typeof api.interactionArchitecture.orderPreview>>, { reason: string }>

/** Auswahl und Anmerkung eines Hinweises. */
interface Pick {
  picked: boolean
  note: string
}

type Phase = 'idle' | 'loading' | 'review' | 'sending' | 'done'

export type C4ReviewState = ReturnType<typeof useC4Review>

export function useC4Review(item: () => FrameItem, viewId: () => string) {
  const store = useInteractionArchitectureStore()
  const review = shallowRef<Review>()
  const picks = ref<Record<string, Pick>>({})
  const text = ref('')
  const phase = ref<Phase>('idle')
  const preview = shallowRef<Preview>()
  const problem = ref<(typeof INTERACTION_REASONS)[number]>()
  const sent = ref<boolean>()
  let shown: { key: string; eventId: string } | undefined
  const ids = new Map<string, string>()

  const chosen = computed(() =>
    (review.value?.findings ?? []).flatMap((finding) => {
      const pick = picks.value[finding.id]
      if (!pick?.picked) return []
      const note = pick.note.trim()
      return [note ? { id: finding.id, note } : { id: finding.id }]
    })
  )
  const keyOf = () => JSON.stringify([item().interactionId, item().version, viewId(), chosen.value, text.value])
  const input = (eventId: string) => ({
    interactionId: item().interactionId,
    version: item().version,
    eventId,
    viewId: viewId(),
    picks: chosen.value,
    text: text.value
  })

  async function load(): Promise<void> {
    problem.value = undefined
    try {
      const result = await api.interactionArchitecture.review({ interactionId: item().interactionId })
      if ('reason' in result) problem.value = result.reason
      else review.value = result
    } catch (error) {
      reportError('Architekturprüfung: Lesen', error)
      problem.value = 'unavailable'
    }
  }

  function change(id: string, next: Partial<Pick>): void {
    picks.value = { ...picks.value, [id]: { picked: false, note: '', ...picks.value[id], ...next } }
  }

  function cancel(): void {
    shown = undefined
    preview.value = undefined
    problem.value = undefined
    phase.value = 'idle'
  }

  async function prepare(): Promise<void> {
    if (!chosen.value.length || !text.value.trim()) return
    const key = keyOf()
    const eventId = ids.get(key) ?? crypto.randomUUID()
    ids.set(key, eventId)
    phase.value = 'loading'
    problem.value = undefined
    try {
      const result = await api.interactionArchitecture.orderPreview(input(eventId))
      if ('reason' in result) {
        problem.value = result.reason
        phase.value = 'idle'
        return
      }
      shown = { key, eventId }
      preview.value = result
      sent.value = undefined
      phase.value = 'review'
    } catch (error) {
      reportError('Architekturprüfung: Vorschau', error)
      problem.value = 'unavailable'
      phase.value = 'idle'
    }
  }

  async function confirm(): Promise<void> {
    if (!shown || phase.value !== 'review') return
    phase.value = 'sending'
    try {
      const result = await store.order(input(shown.eventId))
      if ('reason' in result) {
        problem.value = result.reason
        phase.value = 'review'
        return
      }
      ids.delete(shown.key)
      sent.value = result.sent
      phase.value = 'done'
    } catch (error) {
      reportError('Architekturprüfung: Senden', error)
      problem.value = 'unavailable'
      phase.value = 'review'
    }
  }

  // Eine andere Auswahl, ein anderer Text oder eine andere Sicht als die gezeigte: Die Vorschau gilt nicht mehr.
  watch(keyOf, (key) => {
    if (shown && key !== shown.key && phase.value !== 'sending') cancel()
  })
  // Eine neue Fassung hat eigene Hinweise.
  watch(
    () => [item().interactionId, item().version] as const,
    () => {
      review.value = undefined
      picks.value = {}
      cancel()
    }
  )

  return { review, picks, text, phase, preview, problem, sent, chosen, load, change, prepare, cancel, confirm }
}
