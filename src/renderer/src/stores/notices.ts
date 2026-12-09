import { defineStore } from 'pinia'
import { shallowReactive, shallowRef } from 'vue'
import type { StopPhase } from '../../../shared/session-progress'

/** Ein Beenden, das noch läuft: mit seiner Anfrage, damit nur deren Fortschritt zählt. */
export interface PendingStop {
  requestId: number
  title: string
  phase: StopPhase
}

/**
 * Die Hinweise unten im Fenster (`OperationStack.vue`): ein Hinweis, laufende
 * und gerade beendete Sessions. Aus dem Terminals-Store gezogen (technik/136);
 * ein Modul für alle Hinweise ist technik/139.
 */
export const useNoticesStore = defineStore('notices', () => {
  /**
   * Ein Hinweis im Fenster, etwa warum die Ansicht wechselte, oder eine Meldung
   * des Hauptprozesses (U8) mit dem, was das System sagte, als `detail`.
   */
  const notice = shallowRef<{ text: string; detail?: string | undefined }>()
  /** Liegt die Maus auf den Hinweisen, bleiben sie stehen. */
  let noticesHeld = false
  const noticeTimer = expiring(() => (notice.value = undefined), 10_000)
  /** Sessions, die gerade beendet werden, nach ihrer ID. */
  const pendingStops = shallowReactive(new Map<string, PendingStop>())
  /** Nach dem Beenden: mit `sessionId`, damit „Fortsetzen“ im Hinweis weiß, welche. */
  const stopNotice = shallowRef<{ sessionId: string; title: string; success: boolean }>()
  const stopNoticeTimer = expiring(() => (stopNotice.value = undefined), 5_000)

  /**
   * Ein Hinweis, der nach `ms` verschwindet, außer die Maus liegt darauf: Dann
   * läuft die Zeit erst ab, wenn sie geht.
   */
  function expiring(clear: () => void, ms: number) {
    let timer: ReturnType<typeof setTimeout> | undefined
    const cancel = (): void => clearTimeout(timer)
    const restart = (): void => {
      cancel()
      if (!noticesHeld) timer = setTimeout(clear, ms)
    }
    return { restart, cancel }
  }

  function showNotice(text: string, detail?: string): void {
    notice.value = { text, detail }
    noticeTimer.restart()
  }

  function closeNotice(): void {
    noticeTimer.cancel()
    notice.value = undefined
    releaseIfEmpty()
  }

  /**
   * Verschwindet der letzte Hinweis per Klick, verschwindet die Leiste mit der
   * Maus darauf, ohne `mouseleave`: Spätere Hinweise liefen sonst nie ab (Nachlauf 02).
   */
  function releaseIfEmpty(): void {
    if (!notice.value && !stopNotice.value && !pendingStops.size) noticesHeld = false
  }

  /** Die Maus liegt auf den Hinweisen (`true`) oder ging wieder (`false`). */
  function holdNotices(held: boolean): void {
    noticesHeld = held
    for (const [shown, timer] of [[notice.value, noticeTimer], [stopNotice.value, stopNoticeTimer]] as const) {
      if (!shown) continue
      if (held) timer.cancel()
      else timer.restart()
    }
  }

  /** Das Beenden ist durch: Erfolg oder Fehler, für eine Weile. */
  function showStopped(sessionId: string, title: string, success: boolean): void {
    stopNotice.value = { sessionId, title, success }
    stopNoticeTimer.restart()
  }

  /** „Fortsetzen“ im Hinweis „Session beendet“: Er geht, die Session kommt zurück (`undefined`: keine). */
  function takeUndo(): string | undefined {
    const shown = stopNotice.value
    if (!shown?.success) return undefined
    stopNoticeTimer.cancel()
    stopNotice.value = undefined
    releaseIfEmpty()
    return shown.sessionId
  }

  return { notice, showNotice, closeNotice, holdNotices, pendingStops, stopNotice, showStopped, takeUndo }
})
