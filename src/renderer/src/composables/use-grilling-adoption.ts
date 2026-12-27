/**
 * Die Übernahme einer beantworteten Fragerunde in ihr Dokument im App-Rahmen (agent-driven-interactions/16, 38,
 * Q45), mit `link` in ein verknüpftes Ticket: „Übernahme prüfen“ holt die Änderungsvorschau vom Hauptprozess, „Abbrechen“ verwirft sie ohne Anfrage,
 * „Übernehmen“ schreibt nur gegen den gezeigten Stand. Hat sich die Datei dazwischen geändert, steht das als Wort da
 * und die Vorschau zeigt den neuen Stand; nichts wurde geschrieben.
 */
import { ref, shallowRef } from 'vue'
import type { AdoptionPreview } from '../../../shared/interactions/document-draft'
import type { FrameItem } from '../../../shared/interactions/frame'
import type { LinkTarget } from '../../../shared/interactions/links'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import { adoptionProblemOf, type AdoptionProblem } from '../interactions/adoption-view'
import { useInteractionsStore } from '../stores/interactions'

/** Wo die Übernahme steht: nichts gezeigt, Vorschau wird gelesen, Vorschau offen, wird geschrieben, übernommen. */
export type AdoptionPhase = 'idle' | 'loading' | 'review' | 'writing' | 'done'

export function useGrillingAdoption(item: () => FrameItem, link: () => LinkTarget | undefined = () => undefined) {
  const store = useInteractionsStore()
  const phase = ref<AdoptionPhase>('idle')
  const preview = shallowRef<AdoptionPreview>()
  const problem = ref<AdoptionProblem>()
  /** Ob die Datei bei der letzten Übernahme geschrieben wurde; `false`: Der Abschnitt stand schon so da. */
  const written = ref<boolean>()

  const target = () => {
    const shown = { interactionId: item().interactionId, version: item().version }
    const linked = link()
    return linked ? { ...shown, target: linked } : shown
  }

  /** Liest die Vorschau; ein Grund bleibt als Problem stehen, `keep` behält ein schon gezeigtes. */
  async function review(keep = false): Promise<void> {
    phase.value = 'loading'
    if (!keep) problem.value = undefined
    try {
      const result = await api.interactions.adoptionPreview(target())
      if ('reason' in result) {
        problem.value = adoptionProblemOf(result)
        preview.value = undefined
        phase.value = 'idle'
        return
      }
      preview.value = result
      written.value = undefined
      phase.value = result.adopted ? 'done' : 'review'
    } catch (error) {
      reportError('Übernahme: Vorschau', error)
      problem.value = 'unavailable'
      phase.value = 'idle'
    }
  }

  function cancel(): void {
    preview.value = undefined
    problem.value = undefined
    phase.value = 'idle'
  }

  async function confirm(): Promise<void> {
    const shown = preview.value
    if (!shown || phase.value !== 'review') return
    phase.value = 'writing'
    try {
      const result = await store.adopt(item(), shown.fileVersion, link())
      if (!('reason' in result)) {
        written.value = result.written
        problem.value = undefined
        phase.value = 'done'
        return
      }
      if (adoptionProblemOf(result) === 'model') {
        // Ticket 53: Das Modell hat eine neuere Fassung; dieser Entwurf lässt sich nicht mehr schreiben.
        problem.value = 'model'
        preview.value = undefined
        phase.value = 'idle'
        return
      }
      if (result.reason !== 'conflict') {
        problem.value = result.reason
        phase.value = 'review'
        return
      }
      problem.value = 'changed'
      await review(true)
    } catch (error) {
      reportError('Übernahme: Schreiben', error)
      problem.value = 'unavailable'
      phase.value = 'review'
    }
  }

  return { phase, preview, problem, written, review, cancel, confirm }
}
