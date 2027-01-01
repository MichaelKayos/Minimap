/**
 * Wohin der Verlauf rollt: Wer unten liest, folgt dem Ende; wer weiter oben liest, bleibt dort und erfährt nur, dass unten
 * etwas ist (remote-control/28). Eine eigene Nachricht führt immer ans Ende (263). Eine offene Frage liest man von oben; eine
 * Freigabe steht nicht im Verlauf, sondern am unteren Rand. Nur hier entscheidet sich das, wodurch der Inhalt auch wächst
 * (remote-control/218); solange ein Finger rollt, gar nicht.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch, type Ref } from 'vue'
import type { RemoteHistory, RemoteView } from '../../../../shared/remote'
import { isAtEnd } from '../../sessions/reading'
import { endOf } from '../sessions/session-history'
import { heldLine } from './held-line'
import { fadeIn, glideTo, startIn } from './glide-to'
import { useFinger } from './use-finger'
import type { News } from './use-news'

/** Abstand der Anfrage zum oberen Rand. */
const MARGIN = 12

interface Shown {
  /** Ob der Leser am Ende steht. */
  atEnd: Ref<boolean>
  view: Readonly<Ref<RemoteView | undefined>>
  history: Readonly<Ref<RemoteHistory | undefined>>
  /** Was dazukam, während niemand hinsah. */
  news: Readonly<Ref<News | undefined>>
  /** Welche Anfrage offen ist; leer ohne. */
  requestKey: Readonly<Ref<string>>
  /** Welche Frage eines Agenten offen ist; sie steht als Karte mit `data-open` im Verlauf (431). Eine Anfrage geht vor. */
  questionKey: Readonly<Ref<string>>
  /** Die eigene Nachricht, solange sie unterwegs ist. */
  sending: Readonly<Ref<object | undefined>>
  /** Statt des Gesprächs steht der Entwurf da. */
  showsDraft: Readonly<Ref<boolean>>
}

/** Ändert sich, sobald unten etwas dazukommt, auch wenn nur die letzte Antwort wächst. */
function lastOf(history: RemoteHistory | undefined): string {
  if (!history) return ''
  const last = history.entries.at(-1)
  return `${endOf(history)} ${last?.kind === 'message' ? last.text.length : ''}`
}

/** Braucht in der Ansicht die Referenzen `scroller` und `card`. */
export function useChatScroll({ atEnd, view, history, news, requestKey, questionKey, sending, showsDraft }: Shown) {
  const content = useTemplateRef<{ $el: HTMLElement }>('scroller')
  const scroller = computed(() => content.value?.$el)
  const card = useTemplateRef<{ $el: HTMLElement }>('card')
  /** Was gerade eine Antwort braucht; leer ohne. */
  const askedKey = computed(() => requestKey.value || questionKey.value)
  /** Seine Karte im Verlauf; eine Freigabe hat keine. */
  const asked = (): HTMLElement | undefined => {
    if (card.value) return card.value.$el
    return (!requestKey.value && scroller.value?.querySelector<HTMLElement>('[data-question][data-open]')) || undefined
  }
  /** Unten kam etwas dazu, während man weiter oben liest. */
  const unseen = ref(false)
  /** Die offene Anfrage steht unterhalb des Bildes. */
  const requestBelow = ref(false)
  /** Wohin zuletzt zur Anfrage gerollt wurde; rollt der Leser selbst weiter, gilt es nicht mehr. */
  let pinned: number | undefined
  /** Die Höhe des Verlaufs, zu der `atEnd` gehört. */
  let height = 0
  /** Die Höhe des Inhalts und die Stelle darin, zu denen es gehört. */
  let inside = 0
  let top = 0
  /** Der Verlauf gleitet gerade zum Neuen; so lange rollt ihn hier nichts anderes. */
  let gliding: { stop(): void } | undefined
  const line = heldLine()
  const finger = useFinger(keep)

  function look(): void {
    const box = scroller.value
    if (!box) return
    height = box.clientHeight
    inside = box.scrollHeight
    top = box.scrollTop
    line.note(box)
    atEnd.value = isAtEnd(box)
    if (atEnd.value) unseen.value = false
    const element = asked()
    requestBelow.value =
      !!element && height > 0 && element.getBoundingClientRect().top > box.getBoundingClientRect().bottom - 4 * MARGIN
  }
  /** Wird der Verlauf niedriger, rollt der Browser von selbst; ob jemand am Ende liest, ändert das nicht. */
  function scrolled(): void {
    const box = scroller.value
    if (!box) return
    finger.moved()
    if (gliding) return
    if (height && height !== box.clientHeight) return
    // Am Ende wuchs der Inhalt, und die Seite rollt gleich nach: Niemand ist nach oben gerollt.
    const grew = atEnd.value && inside > 0 && inside < box.scrollHeight && box.scrollTop >= top
    if (!grew) look()
  }
  function toEnd(): void {
    gliding?.stop()
    gliding = undefined
    pinned = undefined
    if (scroller.value) scroller.value.scrollTop = scroller.value.scrollHeight
    look()
  }
  function toRequest(): void {
    const box = scroller.value
    const element = asked()
    // Eine Freigabe steht am unteren Rand: Dann zählt das Ende des Verlaufs.
    if (!element) return toEnd()
    if (!box) return
    gliding?.stop()
    gliding = undefined
    box.scrollTop += element.getBoundingClientRect().top - box.getBoundingClientRect().top - MARGIN
    pinned = box.scrollTop
    look()
  }
  /** Die oberste sichtbare Zeile bleibt, wo sie ist, auch wenn darüber etwas dazukommt. */
  function hold(): void {
    const box = scroller.value
    const shift = box ? line.shift(box) : 0
    if (box && Math.abs(shift) >= 1) box.scrollTop += shift
    look()
  }
  /** Inhalt, Tastatur, Drehen oder ein höherer unterer Rand: Was man las, bleibt im Bild. */
  function keep(): void {
    if (gliding || finger.rolls()) return
    if (pinned !== undefined && pinned === scroller.value?.scrollTop) toRequest()
    else if (atEnd.value) toEnd()
    else hold()
  }
  const sizes = new ResizeObserver(keep)
  const watched = new Set<Element>()
  /** Beobachtet den Rahmen und jeden Teil des Inhalts. */
  function measure(): void {
    const box = scroller.value
    const parts = new Set<Element>(box ? [box, ...box.children] : [])
    for (const part of watched) if (!parts.has(part)) sizes.unobserve(part)
    for (const part of parts) if (!watched.has(part)) sizes.observe(part)
    watched.clear()
    for (const part of parts) watched.add(part)
  }
  const parts = new MutationObserver(measure)
  /** Der Entwurf einer Idee nimmt den Platz des Gesprächs ein: Danach ist es ein neues Element. */
  function attach(now: HTMLElement | undefined, before?: HTMLElement): void {
    if (before) finger.leave(before)
    parts.disconnect()
    if (now) {
      finger.follow(now)
      parts.observe(now, { childList: true })
    }
    measure()
  }
  onMounted(() => attach(scroller.value))
  watch(scroller, attach)
  onBeforeUnmount(() => {
    gliding?.stop()
    attach(undefined, scroller.value)
    sizes.disconnect()
  })

  /** Der Agent schreibt noch, und den Anfang seiner Antwort sah man schon nicht mehr: Wer ihm zusieht, folgt weiter. */
  function streams(box: HTMLElement): boolean {
    const last = [...box.querySelectorAll('.message')].at(-1)
    return view.value?.status === 'running' && !!last && startIn(box, last) < box.scrollTop
  }
  /** So weit, dass das erste Neue oben steht, oder bis ans Ende, wenn alles ins Bild passt. Wuchs nur etwas, bleibt die Stelle. */
  function toNews(box: HTMLElement): void {
    const end = (): number => box.scrollHeight - box.clientHeight
    if (news.value?.grown && streams(box)) return toEnd()
    const mark = news.value?.grown ? undefined : (box.querySelector('[data-news]') ?? undefined)
    if (mark) fadeIn(mark)
    const above = (): number => (mark ? startIn(box, mark) : end())
    // Kam das Neue noch vor dem ersten Bild, beginnt es am Ende des Früheren.
    if (!inside) box.scrollTop = above() - box.clientHeight
    const stays = inside ? box.scrollTop : end()
    const target = (): number => Math.max(0, Math.min(mark ? above() - MARGIN : stays, end()))
    const rested = (): void => {
      gliding = undefined
      look()
      if (!atEnd.value) unseen.value = true
    }
    const glide = glideTo({ box, target, held: finger.rolls, rested })
    if (gliding) gliding = glide
  }
  // Vor `view` und `history`: Wer am Ende stand, gleitet zum Anfang des Neuen, statt an dessen Schluss zu springen.
  watch(news, async (now) => {
    if (!now || !atEnd.value || askedKey.value) return
    if (finger.rolls()) {
      // Unter dem Finger bleibt die Stelle, auch nach dem Loslassen.
      atEnd.value = false
      unseen.value = true
      return
    }
    gliding ??= { stop: () => {} }
    await nextTick()
    const box = scroller.value
    if (box && !askedKey.value) return toNews(box)
    gliding = undefined
  })

  /** Die Anfrage, zu der zuletzt gerollt wurde; wechselt sie, bestimmt sie allein, wohin es geht. */
  let reached = askedKey.value
  watch(view, async (now, before) => {
    if (askedKey.value !== reached) return
    const follows = !before || atEnd.value
    await nextTick()
    if (now?.terminal) return
    if (gliding || finger.rolls()) return
    if (follows) toEnd()
    else hold()
  })
  // Älteres kommt oben dazu: Was man gerade liest, bleibt an seiner Stelle.
  watch(history, async (now, before) => {
    if (!atEnd.value && lastOf(now) !== lastOf(before)) unseen.value = true
    const box = scroller.value
    if (!box || !now || !before || now.from >= before.from) return
    const below = box.scrollHeight - box.scrollTop
    await nextTick()
    box.scrollTop = box.scrollHeight - below
    look()
  })
  watch(sending, async (message) => {
    if (!message) return
    // Schon jetzt, nicht erst beim Rollen: Geht dabei die Tastatur zu, folgt der Verlauf gleich dem Ende.
    atEnd.value = true
    await nextTick()
    toEnd()
  })
  watch(askedKey, async (key, before) => {
    // Eine beantwortete Anfrage stand im Bild; danach geht es am Ende weiter.
    const follows = atEnd.value || (!!before && !requestBelow.value)
    await nextTick()
    reached = key
    // Der untere Rand hat gewechselt. Stand der Fokus dort, geht er auf das, was jetzt zu lesen ist.
    if (document.activeElement === document.body)
      ((follows && asked()) || scroller.value)?.focus({ preventScroll: true })
    if (!follows) hold()
    else if (key && asked()) toRequest()
    else toEnd()
  })

  /** Liegt die offene Anfrage im Bild, ist sie das Ziel, nicht das Ende darunter. */
  const offersEnd = computed(() => !atEnd.value && (requestBelow.value || !askedKey.value))
  watch(showsDraft, async (shown) => {
    await nextTick()
    if (!shown) (askedKey.value ? toRequest : toEnd)()
  })
  /** Auf Wunsch des Lesers; der Knopf dafür verschwindet, darum geht der Fokus mit. */
  function showRequest(): void {
    toRequest()
    asked()?.focus({ preventScroll: true })
  }
  return {
    ...{ unseen, requestBelow, offersEnd, onScroll: scrolled, toRequest: showRequest },
    /** Was unter dem Bild wartet. */
    below: computed(() => (requestBelow.value ? (requestKey.value ? 'request' : 'question') : undefined)),
    toLast: (): void => (requestBelow.value ? showRequest() : toEnd())
  }
}
