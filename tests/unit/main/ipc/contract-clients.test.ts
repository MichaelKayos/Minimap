/**
 * Tabelle über den ganzen Vertrag (architecture/113, ADR 0024): Jeder Eintrag
 * nimmt nur die Arten von Verbindungen an, die er in `clients` nennt; ohne
 * Angabe nur Fenster. Jede andere Art weist der echte Router mit `refused` ab,
 * und kein Handler läuft. Session-Terminals (`terminal.*`, `shell.*`) bleiben
 * immer Fenstern vorbehalten (ADR 0024, Q5).
 */
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { contract, contractEntries } from '@src/shared/contract'
import { CLIENT_KINDS, type ClientKind, type MessageEntry, type RequestEntry } from '@src/shared/contract/define'
import { Failed } from '@src/shared/failure'
import type { Connection } from '@src/main/ports/connection'
import { fakeConnection, fakePage } from '@tests/fakes/connection'
import { routeHarness, type RouteHarness } from '@tests/support/route-harness'
import type * as v from 'valibot'

type Routed = RequestEntry<v.GenericSchema, unknown> | MessageEntry<v.GenericSchema>

const routed = contractEntries.filter((entry): entry is Routed => entry.kind !== 'event')

const senderOf = (kind: ClientKind): Connection => (kind === 'window' ? fakePage(1) : fakeConnection(`${kind}-1`, kind))

/** Je Eintrag und je Art, die er nicht nennt, eine Zeile. */
const refusals = routed.flatMap((entry) =>
  CLIENT_KINDS.filter((kind) => !entry.clients.includes(kind)).map((kind) => ({ entry, kind }))
)

describe('Arten von Clients über den ganzen Vertrag (architecture/113)', () => {
  let harness: RouteHarness<Connection>
  const handler = vi.fn()

  beforeAll(() => {
    harness = routeHarness<Connection>((router) => {
      for (const entry of routed) {
        if (entry.kind === 'request') router.handle(entry, handler)
        else router.on(entry, handler)
      }
    })
  })

  it('jeder Eintrag nimmt Fenster an, außer denen des Erweiterungs-Hosts: Die nimmt nur er (erweiterungen/12)', () => {
    expect(routed.length).toBeGreaterThan(50)
    for (const entry of routed)
      if (entry.channel.startsWith('extension-host.')) expect(entry.clients, entry.channel).toEqual(['extension-host'])
      else expect(entry.clients, entry.channel).toContain('window')
  })

  it.each(refusals.map(({ entry, kind }) => [entry.channel, kind, entry] as const))(
    '%s weist %s ab, ohne Handler',
    async (_channel, kind, entry) => {
      handler.mockClear()
      harness.log.mockClear()
      if (entry.kind === 'request') {
        const thrown: unknown = await harness.call(entry, undefined, senderOf(kind)).then(
          () => undefined,
          (error: unknown) => error
        )
        expect(thrown).toBeInstanceOf(Failed)
        expect((thrown as Failed).failure.kind).toBe('refused')
      } else {
        harness.send(entry, undefined, senderOf(kind))
        expect(harness.log).toHaveBeenCalledWith(`Nachricht ${entry.channel}`, expect.any(Failed))
      }
      expect(handler).not.toHaveBeenCalled()
    }
  )

  it('terminal.* und shell.* sind nie für andere Clients freigeschaltet (ADR 0024, Q5)', () => {
    const sessionTerminals = [...Object.values(contract.terminal), ...Object.values(contract.shell)].filter(
      (entry) => entry.kind !== 'event'
    )
    expect(sessionTerminals.length).toBeGreaterThan(5)
    for (const entry of sessionTerminals) expect(entry.clients, entry.channel).toEqual(['window'])
  })

  it('freigeschaltet sind nur die Ereignisse (erweiterungen/14, 15, 16), die API v1 (erweiterungen/09) und der Host (12)', () => {
    expect(routed.filter((entry) => entry.clients.join() !== 'window').map((entry) => entry.channel)).toEqual([
      'events.subscribe',
      'events.ack',
      'events.since',
      'extension-api.active',
      'extension-api.read-file',
      'extension-api.update-file',
      'extension-api.sessions',
      'extension-api.start-session',
      'extension-api.tickets',
      'extension-api.write-ticket',
      'extension-api.run-command',
      'extension-api.settings',
      'extension-api.set-setting',
      'extension-api.load-data',
      'extension-api.save-data',
      // Git nur lesen (architecture/132).
      'extension-api.git-state',
      'extension-api.log',
      // Eigene Ereignisse senden (erweiterungen/16): nur Fenster und Erweiterungs-Host.
      'extension-events.publish',
      'extension-host.diagnostic',
      'extension-host.parts',
      'extension-host.cursor',
      'extension-host.activated',
      'extension-host.enter',
      'extension-host.failed',
      // Das Statuswort eines Haupt-Teils (erweiterungen/28).
      'extension-host.status',
      'extension-host.reply',
      'extension-host.alive'
    ])
  })

  it('die API v1 ist nur für Fenster und Erweiterungs-Host freigeschaltet, nicht für lokale Clients', () => {
    const api = routed.filter((entry) => entry.channel.startsWith('extension-api.'))
    for (const entry of api) expect(entry.clients, entry.channel).toEqual(['window', 'extension-host'])
  })

  it('eigene Ereignisse senden nur Fenster und Erweiterungs-Host, nie lokale Clients (erweiterungen/16)', () => {
    expect(contract.extensionEvents.publish.clients).toEqual(['window', 'extension-host'])
  })
})
