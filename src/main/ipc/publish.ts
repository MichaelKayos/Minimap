/** Meldet der Oberfläche ein Ereignis aus dem Vertrag. */
import type { EventEntry, ValueOf } from '../../shared/contract/define'

export function publish<E extends EventEntry<unknown>>(
  target: { send(channel: string, ...args: unknown[]): void },
  entry: E,
  value: ValueOf<E>
): void {
  target.send(entry.channel, value)
}

/** Eine Seite der App, wie `broadcast` sie braucht. */
interface Page {
  isDestroyed(): boolean
  send(channel: string, ...args: unknown[]): void
}

let pagesOf: (() => Page[]) | undefined

/** Einmal im Zusammenbau: Woher `broadcast` die offenen Seiten nimmt (`windows.ts`). */
export function providePages(pages: () => Page[]): void {
  pagesOf = pages
}

/** Meldet allen offenen Seiten ein Ereignis, jeder genau einmal. Zerstörte überspringt es. */
export function broadcast<E extends EventEntry<unknown>>(entry: E, value: ValueOf<E>): void {
  if (!pagesOf) throw new Error('providePages fehlt.')
  for (const page of pagesOf()) {
    if (!page.isDestroyed()) publish(page, entry, value)
  }
}
