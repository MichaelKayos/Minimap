/** Meldet der Oberfläche ein Ereignis aus dem Vertrag, geprüft je nach Build (`./outgoing`): In Vitest wirft ein falscher Wert. */
import type { EventEntry, ValueOf } from '../../shared/contract/define'
import type { Page } from '../ports/page'
import { checkOutgoing } from './outgoing'

/** Eine Seite, der `publish` etwas melden kann. */
type PublishTarget = Pick<Page, 'isDestroyed' | 'send'>

/** Eine zerstörte Seite bekommt nichts: Das prüft `publish` selbst, auch nach einem Timer oder `await`. */
export function publish<E extends EventEntry<unknown>>(target: PublishTarget, entry: E, value: ValueOf<E>): void {
  if (target.isDestroyed()) return
  checkOutgoing(entry, value, (problem) => console.error(problem))
  target.send(entry.channel, value)
}

/** Meldet allen offenen Seiten ein Ereignis, jeder genau einmal. Zerstörte überspringt `publish`. */
export type Broadcast = <E extends EventEntry<unknown>>(entry: E, value: ValueOf<E>) => void

/** Im Zusammenbau angelegt: `pages` sagt, welche Seiten offen sind (das Fenster-Register). */
export function broadcaster(pages: () => PublishTarget[]): Broadcast {
  return (entry, value) => {
    for (const page of pages()) publish(page, entry, value)
  }
}
