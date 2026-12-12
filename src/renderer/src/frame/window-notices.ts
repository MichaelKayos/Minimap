/**
 * Hinweise des Hauptprozesses an dieses Fenster (U8). `App.vue` hört immer zu;
 * zeigt das Fenster gerade keine Ansicht mit Hinweisen (etwa „claude fehlt“),
 * warten sie, bis eine da ist, statt verloren zu gehen (Nachlauf 02).
 */
import type { WindowNotice } from '../../../shared/contract/app'

let consumer: ((notice: WindowNotice) => void) | undefined
const waiting: WindowNotice[] = []

/** Von `App.vue` für jede Meldung des Hauptprozesses. */
export function receiveNotice(notice: WindowNotice): void {
  if (consumer) consumer(notice)
  else waiting.push(notice)
}

/** Eine Ansicht, die Hinweise zeigt; bekommt zuerst, was schon wartet. Gibt das Abmelden zurück. */
export function onWindowNotice(handler: (notice: WindowNotice) => void): () => void {
  consumer = handler
  for (const notice of waiting.splice(0)) handler(notice)
  return () => {
    if (consumer === handler) consumer = undefined
  }
}
