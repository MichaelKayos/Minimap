/**
 * Hält einen Teil der Seite aktuell: lädt ihn, hört auf seine Änderungen und lädt dann neu. Zur Sicherheit sieht er auch
 * ohne Meldung nach, ohne Strom öfter. Nur solange das Handy gekoppelt ist, `wanted` gilt und die Ansicht lebt.
 */
import { onScopeDispose, watch } from 'vue'
import { useDomEvent } from '../../composables/use-dom-event'
import { oneAtATime } from '../one-at-a-time'
import { useConnection } from './use-connection'

const WITH_STREAM_MS = 15_000
const WITHOUT_STREAM_MS = 2_500
const RECONNECT_MS = 1_500
/** Was sich zwischen dem ersten Laden und dem Öffnen des Stroms änderte, meldet niemand: So bald sieht die Seite nach. */
const SETTLE_MS = 1_000

export function useLive(topic: string, load: () => Promise<void>, wanted: () => boolean = () => true) {
  const connection = useConnection()
  let disposed = false
  const active = (): boolean => !disposed && connection.paired.value && wanted()
  const loadLatest = oneAtATime(load, active)
  let next: ReturnType<typeof setTimeout> | undefined
  let stream: AbortController | undefined
  /** Der Strom öffnet sich gerade neben dem ersten Laden; seine erste Meldung nennt nichts Neues. */
  let beginning = false
  let settling = false

  const plan = (ms: number): void => {
    clearTimeout(next)
    next = setTimeout(() => void refresh(), ms)
  }

  async function listen(): Promise<void> {
    if (stream) return
    const own = new AbortController()
    stream = own
    await connection.follow(topic, own.signal, changed)
    if (stream !== own) return
    stream = undefined
    if (active()) plan(RECONNECT_MS)
  }

  /** Lädt neu. Fertig, wenn der neue Stand da ist. */
  async function refresh(): Promise<void> {
    clearTimeout(next)
    settling = false
    await loadLatest()
    if (!active()) return
    void listen()
    // Ging das Lesen eben ins Leere, bald wieder, auch wenn der Strom noch offen scheint.
    const calm = connection.live.value && !connection.cut.value ? WITH_STREAM_MS : WITHOUT_STREAM_MS
    plan(settling ? SETTLE_MS : stream ? calm : WITHOUT_STREAM_MS)
    settling = false
  }

  /** Die erste Meldung des Stroms kommt immer; neben dem ersten Laden wartet sie, statt gleich noch einmal zu laden. */
  function changed(): void {
    if (!beginning) return void refresh()
    beginning = false
    settling = true
    plan(SETTLE_MS)
  }

  function begin(): void {
    beginning = true
    void listen()
    void refresh()
  }

  function stop(): void {
    clearTimeout(next)
    stream?.abort()
    stream = undefined
    settling = false
  }

  watch(
    active,
    (on) => {
      if (on) begin()
      else stop()
    },
    { immediate: true }
  )
  // Ein Handy hält die Seite im Hintergrund an; danach ist der Strom oft still tot.
  useDomEvent('document', 'visibilitychange', () => {
    if (document.hidden || !active()) return
    stop()
    begin()
  })
  onScopeDispose(() => {
    disposed = true
    stop()
  })

  return { refresh }
}
