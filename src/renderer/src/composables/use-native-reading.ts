import { computed, nextTick, onBeforeUnmount, onScopeDispose, reactive, shallowRef, watch, type Ref } from 'vue'
import type { SessionId } from '../../../shared/brands'
import type { NativeSnapshot } from '../../../shared/sessions/native-session'
import type { NativeRow } from '../sessions/native-timeline'
import {
  completedIds,
  createContributionNotes,
  placeOf,
  scrollFor,
  selectionInside,
  type ReadingPlace
} from '../sessions/native-reading'
import { isAtEnd } from '../sessions/reading'
import { useNativeReadingStore } from '../stores/native-reading'
import { announce } from './use-announcer'
import { useFollowEnd } from './use-follow-end'
import { useMessages } from './use-i18n'
import { useReadingFocus } from './use-reading-focus'

/** So lange sammelt der Chat fertige Beiträge, bevor er sie in einer Ansage nennt. */
const ANNOUNCE_WAIT = 1500
/** So lange wartet ein Lesepunkt nach dem Öffnen auf seine Zeile. */
const PLACE_WAIT = 2000

const rowsOf = (history: HTMLElement) => Array.from(history.querySelectorAll<HTMLElement>('[data-row]'))

/**
 * Lesen im laufenden nativen Gespräch (native-agent-sessions/53), über `useFollowEnd`:
 * - Lesepunkt und Fokus je Session überdauern den Wechsel der Ansicht; zurück steht der Verlauf wieder dort.
 * - Eine Textauswahl im Verlauf hält ihn an wie die Suche, damit sie bleibt.
 * - Die Anzeigepause friert nur die Darstellung ein; der Lauf geht weiter. Unterbrechen hebt sie auf.
 * - Fertige Beiträge werden gebündelt angesagt, nie je Textfragment.
 */
export function useNativeReading(
  sessionId: SessionId,
  history: Readonly<Ref<HTMLElement | null | undefined>>,
  parts: {
    searching: Readonly<Ref<boolean>>
    snapshot: Readonly<Ref<NativeSnapshot | undefined>>
    /** Die Zeitleiste der Session, reaktiv: Antworten tragen ihren Text in der Zeile. */
    rows: readonly NativeRow[]
    activePane: Readonly<Ref<boolean>>
    /** Die Post der Session: Ihr Stand verlängert den Verlauf. */
    mail: { state: Readonly<Ref<unknown>> }
  }
) {
  const store = useNativeReadingStore()
  const messages = useMessages()
  const t = computed(() => messages.value.nativeChat.reading)
  const frozen = shallowRef<{ rows: NativeRow[] }>()
  const held = computed(() => !!frozen.value)
  let restored = false

  const selecting = () =>
    typeof document !== 'undefined' && !!history.value && selectionInside(document.getSelection(), history.value)
  const { atEnd, scroll, latest } = useFollowEnd(
    history,
    () => !restored || parts.searching.value || held.value || selecting(),
    [parts.snapshot, () => [...parts.rows], parts.mail.state]
  )
  const focus = useReadingFocus(history, (spot) => store.keep(sessionId, { focus: spot }))

  const streaming = () => parts.snapshot.value?.phase === 'active'
  const notes = createContributionNotes((count) => {
    if (!parts.activePane.value) return
    announce(held.value ? `${t.value.contributions(count)} · ${t.value.held}` : t.value.contributions(count))
  }, ANNOUNCE_WAIT)
  watch(
    () => completedIds(parts.rows, streaming()),
    (ids) => {
      if (restored) notes.observe(ids)
    }
  )
  // Das Laufende sagt gleich an, was noch offen ist.
  watch(streaming, (now, before) => {
    if (!before || now || !restored) return
    notes.observe(completedIds(parts.rows, false))
    notes.flush()
  })
  onScopeDispose(notes.dispose)

  /** Rückt die Zeile des Lesepunkts an ihre Stelle; ohne sie gilt die gemerkte Scrollhöhe. Sagt, ob sie da war. */
  function place(element: HTMLElement, at: ReadingPlace): boolean {
    const row = at.atEnd ? undefined : rowsOf(element).find((one) => one.dataset['row'] === at.rowId)
    element.scrollTop = scrollFor(at, element, row?.getBoundingClientRect().top, element.getBoundingClientRect().top)
    atEnd.value = at.atEnd || isAtEnd(element)
    return at.atEnd || !!row
  }
  /** Ein Lesepunkt, dessen Zeile noch nicht dargestellt ist (Antworten kommen nach dem Stand), bis längstens dann. */
  let waiting: { at: ReadingPlace; until: number } | undefined
  /** Stellt Lesepunkt und Fokus der Session wieder her, sobald ihr erster Stand dargestellt ist. */
  function restore(element: HTMLElement): void {
    restored = true
    const { place: at = { atEnd: true }, focus: spot } = store.of(sessionId)
    if (!place(element, at)) waiting = { at, until: Date.now() + PLACE_WAIT }
    notes.observe(completedIds(parts.rows, streaming()))
    focus.restoreFocus(spot)
  }
  watch(
    () => [...parts.rows],
    () => {
      const element = history.value
      if (!waiting || !element) return
      if (Date.now() > waiting.until || place(element, waiting.at)) waiting = undefined
    },
    { flush: 'post' }
  )
  // Wer selbst scrollt, hat seinen Lesepunkt gefunden.
  const settle = () => (waiting = undefined)
  watch(history, (element, _, cleanup) => {
    for (const kind of ['wheel', 'keydown', 'pointerdown'] as const) element?.addEventListener(kind, settle)
    cleanup(() => {
      for (const kind of ['wheel', 'keydown', 'pointerdown'] as const) element?.removeEventListener(kind, settle)
    })
  })
  watch(
    () => !!parts.snapshot.value && history.value,
    async (element) => {
      if (!element || restored) return
      await nextTick()
      if (!restored && history.value === element) restore(element)
    },
    { flush: 'post', immediate: true }
  )

  onBeforeUnmount(() => {
    const element = history.value
    focus.captureFocus()
    // Ein verdeckter Verlauf (schmale Prüfansicht) hat keine Maße; dann bleibt der gemerkte Lesepunkt.
    if (!element || !restored || !element.clientHeight) return
    const viewTop = element.getBoundingClientRect().top
    const boxes = rowsOf(element).map((row) => {
      const box = row.getBoundingClientRect()
      return { id: row.dataset['row'] ?? '', top: box.top, bottom: box.bottom }
    })
    store.keep(sessionId, { place: placeOf(boxes, viewTop, element.scrollTop, atEnd.value) })
  })

  function hold(): void {
    frozen.value = { rows: [...parts.rows] }
  }
  function release(): void {
    frozen.value = undefined
  }
  // Unterbrechen, Fehler oder Verbindungsverlust beenden auch die Pause: Sie verdeckt kein Ende außer dem regulären.
  watch(
    () => {
      const state = parts.snapshot.value
      if (state?.phase === 'active') return state.control === 'interrupting'
      return !!state?.lastRun && state.lastRun.result.kind !== 'completed'
    },
    (stopping) => {
      if (stopping) frozen.value = undefined
    }
  )
  const canHold = computed(() => held.value || streaming())
  // Verschwindet der Knopf der Pause mit dem Fokus darauf, bleibt der Fokus im Verlauf.
  watch(
    canHold,
    (now, before) => {
      const lost =
        typeof document !== 'undefined' && (!document.activeElement || document.activeElement === document.body)
      if (before && !now && lost) history.value?.focus({ preventScroll: true })
    },
    { flush: 'post' }
  )

  return reactive({
    atEnd,
    scroll,
    held,
    /** Die Pause gibt es, solange ein Lauf schreibt oder die Anzeige noch angehalten ist. */
    canHold,
    rows: computed(() => frozen.value?.rows ?? (parts.rows as NativeRow[])),
    toggleHold: () => (held.value ? release() : hold()),
    /** „Zur neuesten Nachricht“: Der Knopf verschwindet, der Fokus bleibt im Verlauf. */
    toLatest(): void {
      latest()
      history.value?.focus({ preventScroll: true })
    }
  })
}
