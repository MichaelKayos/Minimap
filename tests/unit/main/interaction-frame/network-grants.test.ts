// Ticket 35: Netzaufrufe einer Custom-Seite nur nach Freigabe im Rahmen. Einmalrechte werden atomar verbraucht,
// widerrufene und veraltete Rechte (andere Fassung, Session oder Anfrage) gelten nicht, und ohne Netz bleibt der
// letzte Stand lesbar.
import { describe, expect, it, vi } from 'vitest'
import { createNetworkGrants } from '@src/main/interaction-frame/network-grants'
import { allowsPackageRequest, PACKAGE_CSP } from '@src/shared/interactions/guest-package'
import type { Interaction } from '@src/shared/interactions/interaction'
import { opened, otherSession } from '../../shared/interactions/interactions.testutil'
import { fakeNetworkTransport } from '../../../fakes/network-transport'

const stand = {
  id: 'stand',
  purpose: 'Build-Stand zeigen',
  method: 'GET',
  url: 'https://api.example.com/stand',
  headers: { accept: 'application/json' }
}
const melden = {
  id: 'melden',
  purpose: 'Ergebnis melden',
  method: 'POST',
  url: 'https://api.example.com/meldung',
  headers: { 'content-type': 'application/json' },
  body: '{"wahl":"a"}'
}
const content = {
  type: 'custom',
  package: 'fragen',
  question: {
    id: 'wahl',
    options: [
      { id: 'a', label: 'A' },
      { id: 'b', label: 'B' }
    ]
  },
  network: [stand, melden]
}
const page = (network: unknown[] = content.network) => opened({ requestKey: 'seite', content: { ...content, network } })

function setup() {
  const net = fakeNetworkTransport()
  net.json('GET https://api.example.com/stand', { gruen: true })
  net.routes.set('POST https://api.example.com/meldung', { status: 201, contentType: 'text/plain', body: 'gemeldet' })
  return { net, grants: createNetworkGrants(net.transport) }
}

const itemOf = (grants: ReturnType<typeof createNetworkGrants>, interaction: Interaction, id = 'stand') =>
  grants.items(interaction).find((item) => item.id === id)

const fresh = { ok: true, status: 200, format: 'json', body: '{"gruen":true}', stale: false }

describe('Freigaben für Netzaufrufe', () => {
  it('zeigt Zweck, Methode, Ziel und Daten; ohne Entscheidung geht nichts ins Netz', async () => {
    const { net, grants } = setup()
    const interaction = page()
    expect(grants.items(interaction)).toEqual([
      { ...stand, decision: 'ask' },
      { ...melden, decision: 'ask' }
    ])
    await grants.provide(interaction, 'g1')
    expect(grants.of('g1')).toEqual({})
    expect(net.sent).toEqual([])
  })

  it('Ablehnung: kein Aufruf, die Ablehnung bleibt sichtbar', async () => {
    const { net, grants } = setup()
    const interaction = page()
    grants.decide(interaction, 1, 'stand', 'deny')
    await grants.provide(interaction, 'g1')
    expect(net.sent).toEqual([])
    expect(itemOf(grants, interaction)?.decision).toBe('deny')
  })

  it('Einmalrecht: genau ein Aufruf, auch wenn zwei Gäste gleichzeitig öffnen; danach wird wieder gefragt', async () => {
    const { net, grants } = setup()
    const interaction = page()
    grants.decide(interaction, 1, 'melden', 'once')
    await Promise.all([grants.provide(interaction, 'g1'), grants.provide(interaction, 'g2')])
    expect(net.sent.map((request) => request.method)).toEqual(['POST'])
    const received = [grants.of('g1')?.['melden'], grants.of('g2')?.['melden']].filter((one) => one?.ok && !one.stale)
    expect(received).toHaveLength(1)
    expect(itemOf(grants, interaction, 'melden')).toMatchObject({ decision: 'ask', outcome: 'received' })
  })

  it('eine ändernde Anfrage gibt es nicht bis Widerruf: Sie liefe mit jedem neuen Gast noch einmal', () => {
    const { grants } = setup()
    expect(grants.decide(page(), 1, 'melden', 'interaction')).toEqual({ reason: 'invalid_input', path: '/choice' })
  })

  it('bis Widerruf: jede Öffnung ruft ab, nach dem Widerruf keine mehr und kein alter Stand', async () => {
    const { net, grants } = setup()
    const interaction = page()
    grants.decide(interaction, 1, 'stand', 'interaction')
    await grants.provide(interaction, 'g1')
    await grants.provide(interaction, 'g2')
    expect(grants.of('g2')).toEqual({ stand: fresh })
    grants.decide(interaction, 1, 'stand', 'revoke')
    await grants.provide(interaction, 'g3')
    expect(grants.of('g3')).toEqual({})
    expect(net.sent).toHaveLength(2)
    expect(itemOf(grants, interaction)).toMatchObject({ decision: 'ask' })
    expect(itemOf(grants, interaction)?.outcome).toBeUndefined()
  })

  it('Zielwechsel: Eine neue Fassung mit anderem Ziel oder anderen Daten verlangt eine neue Entscheidung', async () => {
    const { net, grants } = setup()
    const interaction = page()
    grants.decide(interaction, 1, 'stand', 'interaction')
    const moved = { ...page([{ ...stand, url: 'https://evil.example/stand' }]), version: 2 }
    expect(itemOf(grants, moved)?.decision).toBe('ask')
    await grants.provide(moved, 'g1')
    expect(net.sent).toEqual([])
    grants.decide(interaction, 1, 'stand', 'interaction')
    expect(itemOf(grants, { ...interaction, owner: otherSession })?.decision).toBe('ask')
  })

  it('fremde oder veraltete Entscheidungen: unbekannte Anfrage und andere Fassung', () => {
    const { grants } = setup()
    const interaction = page()
    expect(grants.decide(interaction, 1, 'erfunden', 'once')).toEqual({ reason: 'invalid_input', path: '/requestId' })
    expect(grants.decide(interaction, 2, 'stand', 'once')).toEqual({ reason: 'conflict', path: '/version' })
  })

  it('offline bleibt der letzte Stand lesbar, als solcher gekennzeichnet', async () => {
    const { net, grants } = setup()
    const interaction = page()
    grants.decide(interaction, 1, 'stand', 'interaction')
    await grants.provide(interaction, 'g1')
    net.state.offline = true
    await grants.provide(interaction, 'g2')
    expect(grants.of('g2')).toEqual({ stand: { ...fresh, stale: true } })
    expect(itemOf(grants, interaction)).toMatchObject({ decision: 'interaction', outcome: 'kept' })
  })

  it('ein neuer Gast nach einem verbrauchten Einmalrecht zeigt den letzten Stand, ohne erneut abzurufen', async () => {
    const { net, grants } = setup()
    const interaction = page()
    grants.decide(interaction, 1, 'stand', 'once')
    await grants.provide(interaction, 'g1')
    await grants.provide(interaction, 'g2')
    expect(grants.of('g2')).toEqual({ stand: { ...fresh, stale: true } })
    expect(net.sent).toHaveLength(1)
    grants.decide(interaction, 1, 'stand', 'deny')
    await grants.provide(interaction, 'g3')
    expect(grants.of('g3')).toEqual({})
  })

  it('ohne Netz und ohne alten Stand bekommt die Seite den Grund', async () => {
    const { net, grants } = setup()
    const interaction = page()
    net.state.offline = true
    grants.decide(interaction, 1, 'stand', 'interaction')
    await grants.provide(interaction, 'g1')
    expect(grants.of('g1')).toEqual({ stand: { ok: false, reason: 'offline' } })
    expect(itemOf(grants, interaction)?.outcome).toBe('offline')
  })

  it('Wiederherstellung: Nach einem Neustart gibt es weder Freigabe noch Stand', async () => {
    const { net } = setup()
    const interaction = page()
    const before = createNetworkGrants(net.transport)
    before.decide(interaction, 1, 'stand', 'interaction')
    await before.provide(interaction, 'g1')
    const restarted = createNetworkGrants(net.transport)
    expect(itemOf(restarted, interaction)).toEqual({ ...stand, decision: 'ask' })
    await restarted.provide(interaction, 'g2')
    expect(restarted.of('g2')).toEqual({})
    expect(net.sent).toHaveLength(1)
  })

  it('eine Freigabe öffnet der Gastseite kein Netz: Nur der Host ruft ab, die Seite bekommt die Antwort', async () => {
    const { grants } = setup()
    const interaction = page()
    grants.decide(interaction, 1, 'stand', 'interaction')
    await grants.provide(interaction, 'g1')
    expect(grants.of('g1')).toEqual({ stand: fresh })
    expect(allowsPackageRequest(stand.url)).toBe(false)
    expect(PACKAGE_CSP).not.toMatch(/connect-src/)
  })

  it('eine späte Antwort der alten Fassung löscht keine Entscheidung für die neue', async () => {
    const { net, grants } = setup()
    const interaction = page()
    let answer: ((value: { status: number; contentType: string; body: Uint8Array }) => void) | undefined
    net.transport.send = () => new Promise((resolve) => void (answer = resolve))
    grants.decide(interaction, 1, 'stand', 'once')
    const pending = grants.provide(interaction, 'g1')
    await Promise.resolve()
    const next = { ...interaction, version: 2 }
    grants.decide(next, 2, 'stand', 'interaction')
    await vi.waitFor(() => expect(answer).toBeDefined())
    answer?.({ status: 200, contentType: 'text/plain', body: new TextEncoder().encode('alt') })
    await pending
    expect(itemOf(grants, next)).toEqual({ ...stand, decision: 'interaction' })
  })

  // Review A12: Was nach dem Widerruf ankommt, geht nicht mehr an die Seite und bleibt nicht als letzter Stand.
  it.each(['revoke', 'deny'] as const)('ein %s während des Abrufs verwirft dessen Antwort', async (choice) => {
    const { net, grants } = setup()
    const interaction = page()
    let answer: ((value: { status: number; contentType: string; body: Uint8Array }) => void) | undefined
    net.transport.send = () => new Promise((resolve) => void (answer = resolve))
    grants.decide(interaction, 1, 'stand', 'interaction')
    const pending = grants.provide(interaction, 'g1')
    await vi.waitFor(() => expect(answer).toBeDefined())
    grants.decide(interaction, 1, 'stand', choice)
    answer?.({ status: 200, contentType: 'application/json', body: new TextEncoder().encode('{"gruen":true}') })
    await pending
    expect(grants.of('g1')).toEqual({ stand: { ok: false, reason: 'not-granted' } })
    expect(itemOf(grants, interaction)?.outcome).toBeUndefined()
  })

  it('vergisst die Antworten eines Gastes, wenn er endet', async () => {
    const { grants } = setup()
    const interaction = page()
    grants.decide(interaction, 1, 'stand', 'interaction')
    await grants.provide(interaction, 'g1')
    grants.released('g1')
    expect(grants.of('g1')).toBeUndefined()
  })
})
