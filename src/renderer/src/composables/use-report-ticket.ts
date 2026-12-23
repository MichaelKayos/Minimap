/**
 * Der Folgeauftrag aus einem Bericht im App-Rahmen (agent-driven-interactions/31, Q45), nach dem Muster der Übernahme
 * einer Fragerunde (`use-grilling-adoption.ts`): „Ticketentwurf prüfen“ holt die Vorschau aus allen gewählten
 * Befunden, auch ausgeblendeten; „Abbrechen“ verwirft sie ohne Anfrage; „Übernehmen“ schreibt genau die gezeigte
 * Auswahl gegen den gezeigten Stand. Ändert sich die Auswahl, während die Vorschau offen ist, geht sie zu: Bestätigt
 * wird nur, was zu sehen war. Dieselbe Auswahl behält ihre `eventId`, bis sie angekommen ist.
 */
import { ref, shallowRef, watch } from 'vue'
import type { AdoptionPreview } from '../../../shared/interactions/document-draft'
import type { FrameItem } from '../../../shared/interactions/frame'
import type { LinkTarget } from '../../../shared/interactions/links'
import type { TicketPick } from '../../../shared/interactions/report-ticket'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import type { AdoptionProblem } from '../interactions/adoption-view'
import { useInteractionReportStore } from '../stores/interaction-report'
import type { AdoptionPhase } from './use-grilling-adoption'

export function useReportTicket(
  item: () => FrameItem,
  picks: () => TicketPick[],
  link: () => LinkTarget | undefined = () => undefined
) {
  const store = useInteractionReportStore()
  const phase = ref<AdoptionPhase>('idle')
  const preview = shallowRef<AdoptionPreview>()
  const problem = ref<AdoptionProblem>()
  const written = ref<boolean>()
  /** Die Auswahl, die die Vorschau zeigt, und ihre ID. */
  let shown: { key: string; picks: TicketPick[]; eventId: string } | undefined
  const ids = new Map<string, string>()

  const keyOf = (list: readonly TicketPick[]) =>
    JSON.stringify([item().interactionId, item().version, link() ?? null, list])

  const input = (list: TicketPick[], eventId: string) => {
    const base = { interactionId: item().interactionId, version: item().version, eventId, picks: list }
    const linked = link()
    return linked ? { ...base, target: linked } : base
  }

  async function review(keep = false): Promise<void> {
    const list = picks()
    if (!list.length) return
    const key = keyOf(list)
    const eventId = ids.get(key) ?? crypto.randomUUID()
    ids.set(key, eventId)
    phase.value = 'loading'
    if (!keep) problem.value = undefined
    try {
      const result = await api.interactionReport.ticketPreview(input(list, eventId))
      if ('reason' in result) {
        problem.value = result.reason
        preview.value = undefined
        phase.value = 'idle'
        return
      }
      shown = { key, picks: list, eventId }
      preview.value = result
      written.value = undefined
      phase.value = result.adopted ? 'done' : 'review'
    } catch (error) {
      reportError('Folgeauftrag: Vorschau', error)
      problem.value = 'unavailable'
      phase.value = 'idle'
    }
  }

  function cancel(): void {
    shown = undefined
    preview.value = undefined
    problem.value = undefined
    phase.value = 'idle'
  }

  async function confirm(): Promise<void> {
    const seen = preview.value
    if (!seen || !shown || phase.value !== 'review') return
    phase.value = 'writing'
    try {
      const result = await store.ticket({ ...input(shown.picks, shown.eventId), fileVersion: seen.fileVersion })
      if (!('reason' in result)) {
        ids.delete(shown.key)
        written.value = result.written
        problem.value = undefined
        phase.value = 'done'
        return
      }
      problem.value = result.reason === 'conflict' && result.path === '/fileVersion' ? 'changed' : result.reason
      if (problem.value === 'changed') return await review(true)
      phase.value = 'review'
    } catch (error) {
      reportError('Folgeauftrag: Schreiben', error)
      problem.value = 'unavailable'
      phase.value = 'review'
    }
  }

  // Eine andere Auswahl oder Fassung als die gezeigte: Die Vorschau gilt nicht mehr.
  watch(
    () => keyOf(picks()),
    (key) => {
      if (shown && key !== shown.key && phase.value !== 'writing') cancel()
    }
  )

  return { phase, preview, problem, written, review, cancel, confirm }
}
