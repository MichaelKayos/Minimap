import { defineStore } from 'pinia'
import { computed, shallowReactive, shallowRef } from 'vue'
import type { StopPhase } from '../../../shared/session-progress'
import type { SessionId } from '../../../shared/brands'

/** Ein Beenden, das noch läuft: mit seiner Anfrage, damit nur deren Fortschritt zählt. */
export interface PendingStop {
  requestId: number
  title: string
  phase: StopPhase
}

/** Wie ein Hinweis aussieht: Erfolg und Eingabehinweis neutral, Fehler rot und angesagt (workflow-board/26). */
type NoticeTone = 'success' | 'hint' | 'error'

/** Was ein Hinweis anbieten kann. `kind` sagt der Oberfläche, worum es geht, `run` tut es. */
export interface NoticeAction {
  kind: string
  label: string
  run: () => void
}

/** Die Art eines Hinweises: Von jeder Art steht höchstens einer da, ein neuer löst den alten ab. */
type NoticeKind = 'window' | 'stop' | 'ticket' | 'board' | 'link-failed'

/** Was ein Aufrufer zeigen will. `ttl` in Millisekunden; `0`: bleibt, bis er geschlossen wird. */
interface NoticeSpec {
  kind: NoticeKind
  tone: NoticeTone
  text: string
  /** Was das System sagte, etwa die Zeilen, die sich nicht löschen ließen. */
  detail?: string | undefined
  action?: NoticeAction | undefined
  /** Worauf sich der Hinweis bezieht, etwa die Session-ID bei „Session beendet“. */
  subject?: SessionId | undefined
  ttl: number
}

interface NoticeItem extends NoticeSpec {
  id: number
}

/** Wie lange Hinweise stehen, bevor sie von selbst gehen. */
export const NOTICE_TTL = { window: 10_000, stop: 5_000, success: 6_000, withAction: 10_000, stays: 0 } as const

/** Wodurch die Hinweise gerade gehalten werden: Maus darauf oder Fokus darin. */
type NoticeHold = 'pointer' | 'focus'

/**
 * Alle Hinweise des Fensters in einem Modul (user-interface/04): die unten im Fenster
 * (`OperationStack.vue`), die zum offenen Ticket und die unter dem Kopf des
 * Boards. Der Ablauf und das Halten beim Überfahren und mit Fokus gelten für
 * alle gleich. Dazu die Sessions, die gerade beendet werden.
 */
export const useNoticesStore = defineStore('notices', () => {
  const items = shallowRef<readonly NoticeItem[]>([])
  const timers = new Map<number, ReturnType<typeof setTimeout>>()
  const holds = new Set<NoticeHold>()
  let lastId = 0
  /** Sessions, die gerade beendet werden, nach ihrer ID. */
  const pendingStops = shallowReactive(new Map<string, PendingStop>())

  /** Der Schritt, in dem das Beenden der Session steht; `undefined`, solange sie niemand beendet. */
  const stopPhaseOf = (id: string | undefined): StopPhase | undefined =>
    id === undefined ? undefined : pendingStops.get(id)?.phase

  const ofKind = (kind: NoticeKind): NoticeItem | undefined => items.value.find((item) => item.kind === kind)

  function startTimer(item: NoticeItem): void {
    clearTimeout(timers.get(item.id))
    timers.delete(item.id)
    if (!item.ttl || holds.size) return
    timers.set(
      item.id,
      setTimeout(() => close(item.id), item.ttl)
    )
  }

  /** Zeigt einen Hinweis und löst den gleicher Art ab. Gibt seine ID zurück. */
  function show(spec: NoticeSpec): number {
    closeKind(spec.kind)
    const item: NoticeItem = { ...spec, id: ++lastId }
    items.value = [...items.value, item]
    startTimer(item)
    return item.id
  }

  /** Schließt den Hinweis mit dieser ID (`false`: Es gab ihn nicht mehr). */
  function close(id: number): boolean {
    const found = items.value.some((item) => item.id === id)
    if (!found) return false
    clearTimeout(timers.get(id))
    timers.delete(id)
    items.value = items.value.filter((item) => item.id !== id)
    releaseIfEmpty()
    return true
  }

  /** Schließt den Hinweis dieser Art, falls einer da ist. */
  function closeKind(kind: NoticeKind): void {
    const found = ofKind(kind)
    if (found) close(found.id)
  }

  /**
   * Verschwindet der letzte Hinweis per Klick, verschwindet die Leiste mit der
   * Maus darauf, ohne `mouseleave`: Spätere Hinweise liefen sonst nie ab (Nachlauf 02).
   */
  function releaseIfEmpty(): void {
    if (!items.value.length && !pendingStops.size) holds.clear()
  }

  /**
   * Die Maus liegt auf den Hinweisen oder der Fokus ist darin: Ihre Zeit steht,
   * bis beides vorbei ist, dann läuft sie von vorn.
   */
  function hold(source: NoticeHold, held: boolean): void {
    if (held) holds.add(source)
    else holds.delete(source)
    for (const item of items.value) {
      if (holds.size) {
        clearTimeout(timers.get(item.id))
        timers.delete(item.id)
      } else startTimer(item)
    }
  }

  /** Ein Hinweis im Fenster, etwa warum die Ansicht wechselte, oder eine Meldung des Hauptprozesses (U8). */
  function showNotice(text: string, detail?: string): void {
    show({ kind: 'window', tone: 'success', text, detail, ttl: NOTICE_TTL.window })
  }

  /** Das Beenden ist durch: Erfolg oder Fehler, für eine Weile. */
  function showStopped(sessionId: SessionId, title: string, success: boolean): void {
    show({ kind: 'stop', tone: success ? 'success' : 'error', text: title, subject: sessionId, ttl: NOTICE_TTL.stop })
  }

  /** „Fortsetzen“ im Hinweis „Session beendet“: Er geht, die Session kommt zurück (`undefined`: keine). */
  function takeUndo(): SessionId | undefined {
    const shown = ofKind('stop')
    if (shown?.tone !== 'success') return undefined
    close(shown.id)
    return shown.subject
  }

  const notice = computed(() => {
    const found = ofKind('window')
    return found && { text: found.text, detail: found.detail }
  })
  const stopNotice = computed(() => {
    const found = ofKind('stop')
    return found?.subject && { sessionId: found.subject, title: found.text, success: found.tone === 'success' }
  })
  /** Der Stapel unten rechts (`OperationStack.vue`) ist zu sehen; er liegt dann auch über der Seite im Studio. */
  const stackShown = computed(
    () => !!pendingStops.size || !!stopNotice.value || !!ofKind('window') || !!ofKind('link-failed')
  )

  return {
    items,
    ofKind,
    stackShown,
    show,
    close,
    closeKind,
    hold,
    notice,
    showNotice,
    pendingStops,
    stopPhaseOf,
    stopNotice,
    showStopped,
    takeUndo
  }
})
