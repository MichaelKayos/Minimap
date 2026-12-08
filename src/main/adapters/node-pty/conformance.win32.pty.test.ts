/**
 * Die Konformitätssuite gegen den Windows-Adapter (`win32/pty.ts`). Der Adapter
 * braucht `utilityProcess` von Electron und läuft darum nicht in Vitest unter
 * Node: Der Fall ist angemeldet und wird übersprungen, bis Ticket 91 ihn unter
 * Windows in Electron laufen lässt (Programme dort: `cmd.exe /c`, `ping`, `more`).
 */
import { describe, it } from 'vitest'

describe('PtyPort-Konformität: ConPTY unter Windows', () => {
  it('Fälle aus tests/pty/conformance-cases.json', ({ skip }) => {
    skip('Braucht Electron (utilityProcess) unter Windows; Ticket technik/91.')
  })
})
