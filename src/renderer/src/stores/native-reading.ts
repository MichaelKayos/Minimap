import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import type { ReadingPlace } from '../sessions/native-reading'

/** Wo der Fokus im Gespräch zuletzt lag; im Nachrichtenfeld mit der Schreibmarke. */
export type FocusSpot = { kind: 'composer'; start: number; end: number } | { kind: 'history' }

/** Die Suche im Gespräch: Suchtext und aktueller Treffer. */
interface FindState {
  query: string
  index: number
}

interface Reading {
  place?: ReadingPlace | undefined
  focus?: FocusSpot | undefined
  find?: FindState | undefined
}

/**
 * Lesepunkt, Fokus und Suche je Session (native-agent-sessions/53). Der Chat einer Session wird bei jedem Wechsel neu
 * aufgebaut; was hier liegt, überdauert den Wechsel der Ansicht, nicht aber einen Neustart. Nichts davon wird gesendet.
 */
export const useNativeReadingStore = defineStore('native-reading', () => {
  const readings = shallowRef<Record<string, Reading>>({})

  function of(sessionId: string): Reading {
    return readings.value[sessionId] ?? {}
  }

  function keep(sessionId: string, parts: Reading): void {
    readings.value = { ...readings.value, [sessionId]: { ...of(sessionId), ...parts } }
  }

  return { of, keep }
})
