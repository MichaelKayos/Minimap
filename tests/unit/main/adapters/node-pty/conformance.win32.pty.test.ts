/**
 * Die Konformitätssuite gegen den Windows-Adapter (`win32/pty.ts`) mit echtem
 * ConPTY. Der Adapter braucht `utilityProcess` von Electron und läuft darum
 * nicht in Vitest unter Node: Der Fall ist angemeldet und wird übersprungen,
 * bis Ticket 91 ihn unter Windows in Electron laufen lässt (Programme dort:
 * `cmd.exe /c`, `ping`, `more`). Über eine Schleife statt ConPTY läuft die
 * Suite gegen denselben Adapter schon in `npm test` (`conformance.win32.test.ts`).
 */
import { describe, it } from 'vitest'

describe('PtyPort-Konformität: ConPTY unter Windows', () => {
  it('Fälle aus fixtures/pty/conformance-cases.json', ({ skip }) => {
    skip('Braucht Electron (utilityProcess) unter Windows; Ticket technik/91.')
  })
})
