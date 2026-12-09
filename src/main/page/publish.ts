/** Meldet der Oberfläche ein Ereignis aus dem Vertrag. Im Entwicklungs-Build geprüft (`./outgoing`). */
import type { EventEntry, ValueOf } from '../../shared/contract/define'
import type { Page } from '../ports/page'
import { checkOutgoing } from './outgoing'

export function publish<E extends EventEntry<unknown>>(
  target: Pick<Page, 'send'>,
  entry: E,
  value: ValueOf<E>
): void {
  checkOutgoing(entry, value, (problem) => console.error(problem))
  target.send(entry.channel, value)
}

/** Eine Seite der App, wie `broadcast` sie braucht. */
type OpenPage = Pick<Page, 'isDestroyed' | 'send'>

/** Meldet allen offenen Seiten ein Ereignis, jeder genau einmal. Zerstörte überspringt es. */
export type Broadcast = <E extends EventEntry<unknown>>(entry: E, value: ValueOf<E>) => void

/** Im Zusammenbau angelegt: `pages` sagt, welche Seiten offen sind (das Fenster-Register). */
export function broadcaster(pages: () => OpenPage[]): Broadcast {
  return (entry, value) => {
    for (const page of pages()) {
      if (!page.isDestroyed()) publish(page, entry, value)
    }
  }
}
