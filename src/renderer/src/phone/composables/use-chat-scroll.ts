/**
 * Wohin der Verlauf rollt: Wer unten liest, folgt dem Ende; wer weiter oben liest, bleibt dort und erfährt nur, dass unten
 * etwas ist (remote-control/28). Eine neue Anfrage liest man von oben: zuerst, was der Agent tun will.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch, type Ref } from 'vue'
import type { RemoteHistory, RemoteView } from '../../../../shared/remote'
import { isAtEnd } from '../../sessions/reading'
import { endOf } from '../sessions/session-history'

/** Abstand der Anfrage zum oberen Rand. */
const MARGIN = 12

interface Shown {
  /** Ob der Leser am Ende steht. */
  atEnd: Ref<boolean>
  view: Readonly<Ref<RemoteView | undefined>>
  history: Readonly<Ref<RemoteHistory | undefined>>
  /** Welche Anfrage offen ist; leer ohne. */
  requestKey: Readonly<Ref<string>>
  /** Der eigene Text, solange er unterwegs ist. */
  sending: Readonly<Ref<string | undefined>>
}

/** Ändert sich, sobald unten etwas dazukommt, auch wenn nur die letzte Antwort wächst. */
function lastOf(history: RemoteHistory | undefined): string {
  if (!history) return ''
  const last = history.entries.at(-1)
  return `${endOf(history)} ${last?.kind === 'message' ? last.text.length : ''}`
}

/** Braucht in der Ansicht die Referenzen `scroller` und `card`. */
export function useChatScroll({ atEnd, view, history, requestKey, sending }: Shown) {
  const content = useTemplateRef<{ $el: HTMLElement }>('scroller')
  const scroller = computed(() => content.value?.$el)
  const card = useTemplateRef<{ $el: HTMLElement }>('card')
  /** Unten kam etwas dazu, während man weiter oben liest. */
  const unseen = ref(false)
  /** Die offene Anfrage steht unterhalb des Bildes. */
  const requestBelow = ref(false)
  /** Wohin zuletzt zur Anfrage gerollt wurde; rollt der Leser selbst weiter, gilt es nicht mehr. */
  let pinned: number | undefined
  /** Die Höhe des Verlaufs, zu der `atEnd` gehört. */
  let height = 0

  function look(): void {
    const box = scroller.value
    if (!box) return
    height = box.clientHeight
    atEnd.value = isAtEnd(box)
    if (atEnd.value) unseen.value = false
    const element = card.value?.$el
    requestBelow.value =
      !!element && height > 0 && element.getBoundingClientRect().top > box.getBoundingClientRect().bottom - 4 * MARGIN
  }
  /** Wird der Verlauf niedriger, rollt der Browser von selbst; ob jemand am Ende liest, ändert das nicht. */
  function scrolled(): void {
    if (!height || height === scroller.value?.clientHeight) look()
  }
  function toEnd(): void {
    pinned = undefined
    if (scroller.value) scroller.value.scrollTop = scroller.value.scrollHeight
    look()
  }
  function toRequest(): void {
    const box = scroller.value
    const element = card.value?.$el
    if (!box || !element) return
    box.scrollTop += element.getBoundingClientRect().top - box.getBoundingClientRect().top - MARGIN
    pinned = box.scrollTop
    look()
  }
  /** Tastatur, Drehen oder ein höherer unterer Rand: Was man las, bleibt im Bild. */
  function resized(): void {
    if (pinned !== undefined && pinned === scroller.value?.scrollTop) toRequest()
    else if (atEnd.value) toEnd()
    else look()
  }
  const observer = new ResizeObserver(resized)
  onMounted(() => {
    if (scroller.value) observer.observe(scroller.value)
  })
  // Der Entwurf einer Idee nimmt den Platz des Gesprächs ein: Danach ist es ein neues Element.
  watch(scroller, (now, before) => {
    if (before) observer.unobserve(before)
    if (now) observer.observe(now)
  })
  onBeforeUnmount(() => observer.disconnect())

  /** Die Anfrage, zu der zuletzt gerollt wurde; wechselt sie, bestimmt sie allein, wohin es geht. */
  let reached = requestKey.value
  watch(view, async (now, before) => {
    if (requestKey.value !== reached) return
    const follows = !before || atEnd.value
    await nextTick()
    if (now?.terminal) return
    if (follows) toEnd()
    else look()
  })
  // Älteres kommt oben dazu: Was man gerade liest, bleibt an seiner Stelle.
  watch(history, async (now, before) => {
    if (!atEnd.value && lastOf(now) !== lastOf(before)) unseen.value = true
    const box = scroller.value
    if (!box || !now || !before || now.from >= before.from) return
    const below = box.scrollHeight - box.scrollTop
    await nextTick()
    box.scrollTop = box.scrollHeight - below
  })
  watch(sending, async (text) => {
    if (text === undefined) return
    atEnd.value = true
    await nextTick()
    toEnd()
  })
  watch(requestKey, async (key, before) => {
    // Eine beantwortete Anfrage stand im Bild; danach geht es am Ende weiter.
    const follows = atEnd.value || (!!before && !requestBelow.value)
    await nextTick()
    reached = key
    // Der untere Rand hat gewechselt. Stand der Fokus dort, geht er auf das, was jetzt zu lesen ist.
    if (document.activeElement === document.body)
      ((follows && card.value?.$el) || scroller.value)?.focus({ preventScroll: true })
    if (!follows) look()
    else if (key) toRequest()
    else toEnd()
  })

  return { unseen, requestBelow, onScroll: scrolled, toEnd, toRequest }
}
