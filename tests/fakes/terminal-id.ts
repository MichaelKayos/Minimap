/**
 * Terminal-Kennungen für Tests (terminal/77): erzeugt über das Schema, nie mit
 * `as`. Im Kern vergibt sie `terminalIdOf` aus der Nummer der PTY; hier genügt
 * eine Nummer, die der Test selbst wählt.
 */
import * as v from 'valibot'
import { terminalIdSchema, type TerminalId } from '@src/shared/brands'
import type { PtyExit, TerminalExit, TerminalKind } from '@src/shared/terminal'
import type { FakeApi } from '@tests/unit/fake-api'

export function tid(pty: number): TerminalId {
  return v.parse(terminalIdSchema, `t${pty}`)
}

/**
 * Meldet wie der Kern, dass für `connection` das Terminal mit der PTY `pty`
 * offen ist (`terminal.opened`), und gibt seine Kennung zurück: Erst danach
 * nimmt ein Terminal der Oberfläche Ausgabe und Ende an.
 */
export function openTerminal(
  api: Pick<FakeApi, 'emitFor'>,
  connection: string,
  pty = 1,
  kind: TerminalKind = 'attach'
): TerminalId {
  const terminalId = tid(pty)
  api.emitFor('terminal.opened', connection, { connection, terminalId, kind })
  return terminalId
}

/**
 * Die Verbindung, für die sich das Fenster als `index`-tes beim Kern anmeldete
 * (`terminal.onOpened`); der Mock kennt nur die Form ohne Schlüssel.
 */
export function openedConnection(api: Pick<FakeApi, 'terminal'>, index = 0): string {
  const key: unknown = api.terminal.onOpened.mock.calls[index]?.[0]
  if (typeof key !== 'string') throw new Error('Keine Anmeldung für terminal.opened')
  return key
}

/** Das Ende eines Terminals der Art `kind` mit der PTY `pty`, wie der Kern es mit `terminal.exit` meldet. */
export function terminalEnd(
  kind: TerminalKind,
  extra: Pick<TerminalExit, 'sessionId' | 'connection'> = {},
  exit: PtyExit = { kind: 'exited', code: 0, beforeOutput: false, killed: false },
  pty = 1
): TerminalExit {
  return { terminalId: tid(pty), kind, exit, ...extra }
}
