/**
 * Der Kern hinter einer Shell, für die Tests von `ShellTerminal.vue`
 * (terminal/77): `shell.open` meldet das Terminal mit `terminal.opened`,
 * Ausgabe und Ende kommen über `terminal.*` unter seiner Kennung.
 */
import type { ShellOpened } from '@src/shared/terminal'
import type { FakeApi } from '@tests/unit/fake-api'
import { openTerminal, terminalEnd, tid } from '@tests/fakes/terminal-id'

export const opened = { ok: true, shell: 'pwsh', folder: 'C:\\arbeit\\projekt' } as const

/**
 * `shell.open` wie der Kern: Ist die Shell offen, meldet er ihr Terminal für
 * die Verbindung mit `terminal.opened`, vor dem Puffer und vor der Antwort.
 */
export function coreOpen(
  api: () => FakeApi | undefined,
  result: ShellOpened = opened,
  replay?: string,
  wait?: Promise<void>
) {
  return async ({ connection }: { connection?: string }): Promise<ShellOpened> => {
    await wait
    const fake = api()
    if (!result.ok || connection === undefined || !fake) return result
    const terminalId = openTerminal(fake, connection, 1, 'shell')
    if (replay !== undefined) fake.emitFor('terminal.data', terminalId, { terminalId, phase: 'replay', data: replay })
    return result
  }
}

/** Die Fake-API eines Falls, sobald er montiert ist; `coreOpen` braucht sie erst beim Öffnen. */
export function laterApi() {
  const holder: { api?: FakeApi } = {}
  return { holder, api: () => holder.api }
}

/** Ausgabe des Terminals der Shell `1`, wie der Kern sie schickt. */
export const output = (api: FakeApi, phase: 'replay' | 'live', data: string, connection?: string) =>
  api.emitFor('terminal.data', tid(1), {
    terminalId: tid(1),
    phase,
    data,
    ...(connection !== undefined && { connection })
  })

/** Das Ende des Terminals der Shell `1` mit Code `code`. */
export const shellEnd = (api: FakeApi, code: number, connection?: string) =>
  api.emitFor(
    'terminal.exit',
    tid(1),
    terminalEnd('shell', connection !== undefined ? { connection } : {}, {
      kind: 'exited',
      code,
      beforeOutput: false,
      killed: false
    })
  )
