/** Meldet der Oberfläche ein Ereignis aus dem Vertrag. */
import type { EventEntry, ValueOf } from '../../shared/contract/define'

export function publish<E extends EventEntry<unknown>>(
  target: { send(channel: string, ...args: unknown[]): void },
  entry: E,
  value: ValueOf<E>
): void {
  target.send(entry.channel, value)
}
