/** Meldet einer Verbindung ein Ereignis aus dem Vertrag, geprüft je nach Build (`./outgoing`): In Vitest wirft ein falscher Wert. */
import type { EventEntry, ValueOf } from '../../shared/contract/define'
import type { Connection } from '../ports/connection'
import { checkOutgoing } from './outgoing'

/** Eine Verbindung, der `publish` etwas melden kann. */
type PublishTarget = Pick<Connection, 'isClosed' | 'send'>

/** Eine geschlossene Verbindung bekommt nichts: Das prüft `publish` selbst, auch nach einem Timer oder `await`. */
export function publish<E extends EventEntry<unknown>>(target: PublishTarget, entry: E, value: ValueOf<E>): void {
  if (target.isClosed()) return
  checkOutgoing(entry, value, (problem) => console.error(problem))
  target.send(entry.channel, value)
}

/** Meldet allen offenen Verbindungen ein Ereignis, jeder genau einmal. Geschlossene überspringt `publish`. */
export type Broadcast = <E extends EventEntry<unknown>>(entry: E, value: ValueOf<E>) => void

/** Im Zusammenbau angelegt: `pages` sagt, welche Seiten offen sind (das Fenster-Register). */
export function broadcaster(pages: () => PublishTarget[]): Broadcast {
  return (entry, value) => {
    for (const page of pages()) publish(page, entry, value)
  }
}
