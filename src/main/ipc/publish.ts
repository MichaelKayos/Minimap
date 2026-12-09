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

let pagesOf: (() => OpenPage[]) | undefined

/** Einmal im Zusammenbau: Woher `broadcast` die offenen Seiten nimmt (`windows.ts`). */
export function providePages(pages: () => OpenPage[]): void {
  pagesOf = pages
}

/** Meldet allen offenen Seiten ein Ereignis, jeder genau einmal. Zerstörte überspringt es. */
export function broadcast<E extends EventEntry<unknown>>(entry: E, value: ValueOf<E>): void {
  if (!pagesOf) throw new Error('providePages fehlt.')
  for (const page of pagesOf()) {
    if (!page.isDestroyed()) publish(page, entry, value)
  }
}
