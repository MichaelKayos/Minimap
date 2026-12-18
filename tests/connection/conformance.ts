/**
 * Konformitätssuite für den Port `Connection` (architecture/112): was jede
 * Verbindung zusagt, ob die Hülle einer Seite von Electron
 * (`adapters/electron/window-connection.ts`) oder ein Ersatz aus
 * `tests/fakes/connection.ts`. Eine Umsetzung bringt nur eine Fabrik mit:
 * eine offene Verbindung, die Sendungen, die bei ihr angekommen sind, und wie
 * man sie schließt.
 */
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { connectionIdSchema } from '../../src/shared/brands'
import { windowConnectionId, type Connection } from '../../src/main/ports/connection'

export interface OpenConnection {
  connection: Connection
  /** Was bisher angekommen ist, je Sendung Kanal und Wert. */
  sent(): readonly (readonly [string, unknown])[]
  close(): void
}

export function connectionConformance(name: string, open: () => OpenConnection): void {
  describe(`Verbindung: ${name}`, () => {
    it('trägt eine Kennung des Kerns und eine bekannte Art', () => {
      const { connection } = open()

      expect(v.is(connectionIdSchema, connection.id)).toBe(true)
      expect(['window', 'extension-host', 'local']).toContain(connection.kind)
    })

    it('behält ihre Kennung, solange sie lebt, und eine andere Verbindung hat eine andere', () => {
      const first = open().connection
      const before = first.id

      expect(first.id).toBe(before)
      expect(open().connection.id).not.toBe(before)
    })

    it('ein Fenster trägt die Kennung, die der Kern seiner Seite gibt', () => {
      const { connection } = open()
      if (connection.kind !== 'window') return

      expect('pageId' in connection && connection.id === windowConnectionId(Number(connection.pageId))).toBe(true)
    })

    it('liefert jede Sendung mit Kanal und Wert, in der Reihenfolge', () => {
      const { connection, sent } = open()

      connection.send('test.eins', { wert: 1 })
      connection.send('test.zwei', 'zwei')

      expect(sent()).toEqual([
        ['test.eins', { wert: 1 }],
        ['test.zwei', 'zwei']
      ])
    })

    it('ist offen, bis sie schließt, und bleibt dann geschlossen', () => {
      const { connection, close } = open()
      expect(connection.isClosed()).toBe(false)

      close()

      expect(connection.isClosed()).toBe(true)
      expect(connection.isClosed()).toBe(true)
    })
  })
}
