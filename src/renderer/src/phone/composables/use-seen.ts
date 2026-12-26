/**
 * Was die Handyseite von den zuletzt geöffneten Sessions zeigte (remote-control/58): Wer zurückkehrt, sieht es sofort,
 * und das Neue ersetzt es. Nur im Speicher der Seite; mit dem Zugang ist es vergessen.
 */
import { inject, provide, type InjectionKey } from 'vue'
import type { RemoteHistory, RemoteView } from '../../../../shared/remote'
import { RecentCache } from '../../../../shared/environment/recent-cache'

interface Seen {
  view: RemoteView
  history: RemoteHistory | undefined
}
/** Ein Verlauf kann groß sein; mehr als diese öffnet man selten im Wechsel. */
const KEPT = 6

export const seenKey: InjectionKey<{ current: RecentCache<string, Seen> }> = Symbol('seen')

export const createSeen = () => ({ current: new RecentCache<string, Seen>(KEPT) })

/** Einmal je Seite (`use-page.ts`). */
export function provideSeen(): { forget(): void } {
  const store = createSeen()
  provide(seenKey, store)
  return { forget: () => (store.current = new RecentCache(KEPT)) }
}

export function useSeen(id: string): { last: Seen | undefined; keep(seen: Seen): void } {
  const store = inject(seenKey)
  if (!store) throw new Error('Kein letzter Stand: PhoneApp.vue stellt ihn bereit.')
  // Nach dem Entzug des Zugangs gilt ein neuer Speicher; eine späte Antwort landet im alten.
  const own = store.current
  return { last: own.get(id), keep: (seen) => own.set(id, seen) }
}
