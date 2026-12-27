import { nextTick, onScopeDispose, ref, shallowRef, watch, type Ref } from 'vue'
import type { SessionId } from '../../../shared/brands'
import type { HistoryEntry } from '../../../shared/session'
import { readableError, type ReadableError } from '../errors/readable-error'
import { createRenderer } from '../preview/renderer'
import { textsToRender } from '../sessions/message-markdown'
import { isAtEnd, mergeRendered, topLineIndex } from '../sessions/reading'
import { latest } from '../util/latest'
import { currentLanguage } from './use-i18n'

/**
 * So viele Nachrichten stellt der Arbeits-Thread auf einmal dar. Wenige: Läuft
 * ein Auftrag in die Zeitgrenze, bleiben nur sie Klartext.
 */
const BATCH_SIZE = 5

interface ReadingServices {
  history: (id: SessionId) => Promise<HistoryEntry[]>
  /** Der Arbeits-Thread für Markdown; im Test ein eigener. */
  renderer?: typeof createRenderer
}

/** Die erste Zeile des Verlaufs, die oben im Bild steht, mit ihrem Abstand zum Rand. */
function topLine(el: HTMLElement): { index: number; offset: number } | undefined {
  const top = el.getBoundingClientRect().top
  const lines = Array.from(el.children)
  const index = topLineIndex(
    lines.map((line) => line.getBoundingClientRect().bottom),
    top
  )
  return index === undefined ? undefined : { index, offset: lines[index]!.getBoundingClientRect().top - top }
}

/**
 * Der Verlauf der Leseansicht (infrastructure/24): Er lädt neu, wenn sich die Session oder ihre
 * Aktivität ändert; nur die letzte Antwort zählt. Nach einem Fehler steht nur die Meldung da.
 * Die Nachrichten erscheinen erst als Klartext und dann, in kleinen Aufträgen nacheinander,
 * als Markdown (`rendered`: je Text das HTML oder `null`, wenn es nicht ging).
 */
export function useReadingHistory(
  session: { id: () => SessionId; activity: () => unknown },
  scroller: Readonly<Ref<HTMLElement | undefined>>,
  services: ReadingServices
) {
  const history = shallowRef<HistoryEntry[]>()
  const failure = ref<ReadableError>()
  const rendered = shallowRef(new Map<string, string | null>())

  /**
   * Wer unten liest, folgt dem Ende. Wer weiter oben liest, behält seine Stelle,
   * auch wenn darüber Nachrichten als Markdown erscheinen und ihre Höhe ändern.
   */
  async function keepingPlace(change: () => void): Promise<void> {
    const el = scroller.value
    const atEnd = !el || isAtEnd(el)
    const place = !atEnd && el ? topLine(el) : undefined
    change()
    await nextTick()
    const now = scroller.value
    if (!now) return
    if (atEnd) {
      now.scrollTop = now.scrollHeight
      return
    }
    const line = place && now.children[place.index]
    if (!line) return
    now.scrollTop += line.getBoundingClientRect().top - now.getBoundingClientRect().top - place.offset
  }

  /**
   * Die Texte, die in der aktuellen Sprache dargestellt sind oder dabei
   * scheiterten. Die Darstellung fügt eigenen Text ein (etwa „Bild:“): Nach dem
   * Umschalten kommen alle noch einmal dran, das alte HTML bleibt bis dahin stehen.
   */
  let current = new Set<string>()
  let rendering = false
  const renderer = (services.renderer ?? createRenderer)((job, result) => {
    rendering = false
    if (job.kind !== 'markdowns') return
    const shown = new Set(history.value?.flatMap((entry) => (entry.kind === 'message' ? [entry.text] : [])))
    const merged = mergeRendered({
      before: { rendered: rendered.value, current },
      shown,
      texts: job.texts,
      htmls: result.htmls,
      jobLanguage: job.uiLanguage,
      language: currentLanguage()
    })
    current = merged.current
    void keepingPlace(() => (rendered.value = merged.rendered))
    renderMore()
  })
  // Immer nur ein Auftrag zugleich: So stellt ein Live-Update nichts doppelt dar.
  function renderMore(): void {
    if (rendering || !history.value) return
    const texts = textsToRender(history.value, current, BATCH_SIZE)
    if (!texts.length) return
    rendering = true
    renderer.render({ kind: 'markdowns', profile: 'chat', texts, uiLanguage: currentLanguage() })
  }
  watch(currentLanguage, () => {
    current = new Set()
    renderMore()
  })

  const nextRequest = latest()
  async function load(): Promise<void> {
    const isLatest = nextRequest()
    try {
      const entries = await services.history(session.id())
      // Eine spätere Abfrage ist neuer.
      if (!isLatest()) return
      await keepingPlace(() => {
        history.value = entries
        failure.value = undefined
      })
      renderMore()
    } catch (error) {
      if (isLatest()) failure.value = readableError(error)
    }
  }

  // Das Transkript ändert sich mit der Aktivität der Session.
  watch([session.id, session.activity], load, { immediate: true })
  onScopeDispose(() => renderer.close())

  /** Vor einer Änderung am Verlauf, die nicht von hier kommt, etwa der Karte am Ende: hält die Stelle wie oben. */
  const keepPlace = (): Promise<void> => keepingPlace(() => undefined)

  return { history, failure, rendered, keepPlace }
}
