import * as v from 'valibot'
import { beforeEach, describe, expect, it } from 'vitest'
import { createAccessRegister, type AccessRegister, type PreGrantedAccess } from '@src/main/agent-api'
import { agentIdSchema, clientIdSchema, type AccessHolder, type Caller } from '@src/shared/agent-api/caller'
import { absolutePath, sessionIdSchema } from '@src/shared/brands'
import { recordingEvents, type RecordingEvents } from '@tests/fakes/event-sink'

const U = absolutePath('/u')
const V = absolutePath('/v')
const agentId = v.parse(agentIdSchema, 'minimap')
const clientId = v.parse(clientIdSchema, 'codex-1')
const agent: AccessHolder = { kind: 'agent', agentId }
const client: AccessHolder = { kind: 'client', clientId }
const ownAgent = (environment = U): Caller => ({ kind: 'minimap-agent', agentId, environment })
const codex = (environment = U): Caller => ({ kind: 'external', client: clientId, connection: 'cli', environment })
const MINUTE = 60_000

let now = 1_000
let timers: { at: number; done: () => void; disposed: boolean }[] = []
let preGranted: PreGrantedAccess = {}
let events: RecordingEvents
let written: [string, string, string | undefined][] = []
let changes = 0

/** Die Uhr läuft weiter; fällige Zeitgeber feuern. */
function advance(ms: number): void {
  now += ms
  for (const timer of timers.filter((one) => one.at <= now && !one.disposed)) {
    timer.disposed = true
    timer.done()
  }
}

function register(): AccessRegister {
  return createAccessRegister({
    now: () => now,
    timer: (ms, done) => {
      const timer = { at: now + ms, done, disposed: false }
      timers.push(timer)
      return { dispose: () => (timer.disposed = true) }
    },
    events,
    platform: 'posix',
    preGranted: () => preGranted,
    writePreGrant: (environment, holder, level) =>
      written.push([environment, holder.kind === 'client' ? holder.clientId : holder.agentId, level])
  })
}

const ask = (access: AccessRegister, caller: Caller, required: 'view' | 'see' | 'control' = 'see') =>
  access.check({ caller, required, environment: U, pageIncluded: true })

beforeEach(() => {
  now = 1_000
  timers = []
  preGranted = {}
  written = []
  changes = 0
  events = recordingEvents('test', () => now)
})

describe('Register der Zugriffe (agenten-zugriff/07)', () => {
  it('eigener Agent hat Ansicht ohne Erteilung und ohne Anfrage', () => {
    const access = register()
    expect(ask(access, ownAgent(), 'view')).toEqual({ ok: true, level: 'view' })
    expect(events.names()).toEqual([])
  })

  it('über der Stufe: sofort access-pending, eine offene Anfrage, die zweite zählt nicht doppelt', () => {
    const access = register()
    expect(ask(access, codex())).toEqual({ reason: 'access-pending', askable: false })
    expect(ask(access, codex())).toEqual({ reason: 'access-pending', askable: false })
    expect(ask(access, codex(), 'view')).toEqual({ reason: 'access-pending', askable: false })
    expect(access.current()).toEqual([{ state: 'pending', holder: client, environment: U, level: 'see' }])
    expect(events.events.map(({ name, payload }) => [name, payload])).toEqual([
      ['access.requested', { environment: U, holder: { kind: 'client', clientId }, level: 'see' }]
    ])
  })

  it('eine Anfrage für eine höhere Stufe hebt die offene an', () => {
    const access = register()
    ask(access, codex(), 'view')
    ask(access, codex(), 'control')
    expect(access.current()).toEqual([{ state: 'pending', holder: client, environment: U, level: 'control' }])
    expect(events.names()).toEqual(['access.requested', 'access.requested'])
  })

  it('kein Eintrag für ein Fenster einer anderen Umgebung und bei „Seite mitsenden“ aus', () => {
    const access = register()
    expect(access.check({ caller: codex(V), required: 'see', environment: U, pageIncluded: true })).toEqual({
      reason: 'outside-scope',
      askable: false
    })
    expect(access.check({ caller: ownAgent(), required: 'view', environment: U, pageIncluded: false })).toEqual({
      reason: 'no-access',
      askable: false
    })
    expect(access.current()).toEqual([])
  })

  it('erteilt für 15 Minuten (Vorgabe): erledigt die Anfrage, gilt bis zur Frist, dann access-expired und neue Anfrage', () => {
    const access = register()
    ask(access, codex())
    access.grant(client, U, 'see')
    expect(access.current()).toEqual([
      { state: 'granted', holder: client, environment: U, level: 'see', until: 1_000 + 15 * MINUTE }
    ])
    expect(ask(access, codex())).toEqual({ ok: true, level: 'see' })
    advance(15 * MINUTE - 1)
    expect(ask(access, codex())).toEqual({ ok: true, level: 'see' })
    // Der Zeitgeber steht eine Millisekunde nach der Frist: Ein früher setTimeout beendet so nichts zu früh.
    advance(2)
    expect(events.names()).toEqual(['access.requested', 'access.granted', 'access.ended'])
    expect(events.events[2]!.payload).toEqual({
      environment: U,
      holder: { kind: 'client', clientId },
      level: 'see',
      ending: 'expired'
    })
    expect(ask(access, codex())).toEqual({ reason: 'access-expired', askable: true })
    expect(ask(access, codex())).toEqual({ reason: 'access-pending', askable: false })
    expect(events.names().at(-1)).toBe('access.requested')
  })

  it('kommt der Zeitgeber zu spät, beendet der nächste Aufruf den Zugriff selbst, und nur einmal', () => {
    const access = register()
    access.grant(client, U, 'see', '1h')
    now += 60 * MINUTE
    expect(ask(access, codex())).toEqual({ reason: 'access-expired', askable: true })
    advance(0)
    expect(events.names().filter((name) => name === 'access.ended')).toHaveLength(1)
  })

  it('bis zum Ende der App: kein Zeitgeber, gilt auch nach Tagen', () => {
    const access = register()
    access.grant(client, U, 'control', 'app')
    expect(timers).toEqual([])
    advance(72 * 60 * MINUTE)
    expect(ask(access, codex())).toEqual({ ok: true, level: 'control' })
    expect(events.events[0]!.payload).toMatchObject({ duration: 'app', level: 'control' })
  })

  it('Widerruf sofort: access-revoked, keine Anfrage von selbst, bis der Nutzer neu erteilt', () => {
    const access = register()
    access.grant(client, U, 'see', '1h')
    access.revoke(client, U)
    expect(timers[0]!.disposed).toBe(true)
    expect(ask(access, codex())).toEqual({ reason: 'access-revoked', askable: false })
    expect(access.current()).toEqual([])
    expect(events.names()).toEqual(['access.granted', 'access.ended'])
    expect(events.events[1]!.payload).toMatchObject({ ending: 'revoked' })
    access.grant(client, U, 'see')
    expect(ask(access, codex())).toEqual({ ok: true, level: 'see' })
  })

  it('ein Zugriff des Agenten gilt in jeder seiner Sessions und endet mit dem Widerruf in allen', () => {
    const access = register()
    access.grant(agent, U, 'see')
    const sessions = ['s-1', 's-2'].map((id): Caller => ({
      kind: 'minimap-agent',
      agentId,
      environment: U,
      sessionId: v.parse(sessionIdSchema, id)
    }))
    for (const caller of sessions) expect(ask(access, caller)).toEqual({ ok: true, level: 'see' })
    access.revoke(agent, U)
    for (const caller of sessions) expect(ask(access, caller)).toEqual({ reason: 'access-revoked', askable: false })
    expect(ask(access, sessions[0]!, 'view')).toEqual({ ok: true, level: 'view' })
  })

  it('derselbe Ordner in anderer Schreibweise ist derselbe Eintrag: Widerruf trifft ihn', () => {
    preGranted = { '/v/': { 'client:codex-1': 'see' } }
    const access = register()
    access.grant(client, absolutePath('/u/'), 'see')
    access.revoke(client, U)
    access.revoke(client, V)
    expect(ask(access, codex())).toEqual({ reason: 'access-revoked', askable: false })
    expect(access.check({ caller: codex(V), required: 'see', environment: V, pageIncluded: true })).toEqual({
      reason: 'access-revoked',
      askable: false
    })
    expect(access.current()).toEqual([])
  })

  it('ein Ordner der Einstellung, der keiner ist, zählt nicht', () => {
    preGranted = { '': { 'client:codex-1': 'see' } }
    const access = register()
    expect(access.current()).toEqual([])
  })

  it('Zugriffe hängen an der Umgebung', () => {
    const access = register()
    access.grant(client, V, 'see')
    expect(ask(access, codex())).toEqual({ reason: 'access-pending', askable: false })
  })

  it('endAllOf beendet alles des Halters in jeder Umgebung, auch offene Anfragen, und nichts der anderen', () => {
    const access = register()
    access.grant(client, U, 'see')
    access.grant(client, V, 'view', 'app')
    access.grant(agent, U, 'see')
    access.check({ caller: codex(V), required: 'control', environment: V, pageIncluded: true })
    access.endAllOf(client)
    expect(access.current()).toEqual([
      { state: 'granted', holder: agent, environment: U, level: 'see', until: 1_000 + 15 * MINUTE }
    ])
    expect(events.names().filter((name) => name === 'access.ended')).toHaveLength(2)
  })

  describe('vorab erteilt (Einstellung agentApiAccess)', () => {
    it('gilt ohne Anfrage und ohne Frist; „Aus“ und fremde Halter zählen nicht', () => {
      preGranted = { '/u': { 'client:codex-1': 'see', 'agent:minimap': 'off', 'kein-halter': 'control' } }
      const access = register()
      expect(ask(access, codex())).toEqual({ ok: true, level: 'see' })
      expect(ask(access, ownAgent())).toEqual({ reason: 'access-pending', askable: false })
      advance(24 * 60 * MINUTE)
      expect(ask(access, codex())).toEqual({ ok: true, level: 'see' })
    })

    it('wird bei jedem Aufruf neu gelesen', () => {
      const access = register()
      preGranted = { '/u': { 'client:codex-1': 'control' } }
      expect(ask(access, codex(), 'control')).toEqual({ ok: true, level: 'control' })
      preGranted = {}
      expect(ask(access, codex(), 'control')).toEqual({ reason: 'access-pending', askable: false })
    })

    it('ein Widerruf beendet sie bis zum Ende der App', () => {
      preGranted = { '/u': { 'client:codex-1': 'see' } }
      const access = register()
      access.revoke(client, U)
      expect(ask(access, codex())).toEqual({ reason: 'access-revoked', askable: false })
      expect(events.events.map(({ payload }) => payload)).toEqual([
        { environment: U, holder: { kind: 'client', clientId }, level: 'see', ending: 'revoked' }
      ])
      access.revoke(client, U)
      expect(events.names()).toHaveLength(1)
    })

    it('Widerruf von vorab „Ansicht“ und erteiltem „Sehen“: das Ende hält „Sehen“, Sehen fragt nicht neu an', () => {
      preGranted = { '/u': { 'client:codex-1': 'view' } }
      const access = register()
      access.grant(client, U, 'see')
      access.revoke(client, U)
      const before = events.names().length
      expect(ask(access, codex(), 'see')).toEqual({ reason: 'access-revoked', askable: false })
      expect(events.names()).toHaveLength(before)
      expect(access.overview(U).requests).toEqual([])
    })

    it('endAllOf beendet auch vorab erteilte', () => {
      preGranted = { '/v': { 'client:codex-1': 'view' } }
      const access = register()
      access.endAllOf(client)
      expect(access.check({ caller: codex(V), required: 'view', environment: V, pageIncluded: true })).toEqual({
        reason: 'access-revoked',
        askable: false
      })
    })
  })

  it('dispose hält die Zeitgeber an, ohne Ereignisse', () => {
    const access = register()
    access.grant(client, U, 'see')
    access.dispose()
    expect(timers[0]!.disposed).toBe(true)
    expect(events.names()).toEqual(['access.granted'])
  })

  it('antwortet sofort, ohne auf den Nutzer zu warten', () => {
    const access = register()
    const verdict = ask(access, codex())
    expect(verdict).not.toBeInstanceOf(Promise)
  })

  describe('Oberfläche (agenten-zugriff/17)', () => {
    it('Ablehnen beendet die Anfrage mit declined und fragt nicht von selbst neu an', () => {
      const access = register()
      ask(access, codex(), 'control')
      access.decline(client, U)
      expect(events.events.at(-1)?.payload).toEqual({
        environment: U,
        holder: { kind: 'client', clientId },
        level: 'control',
        ending: 'declined'
      })
      expect(ask(access, codex(), 'see')).toEqual({ reason: 'no-access', askable: false })
      expect(access.overview(U).requests).toEqual([])
      access.decline(client, U)
      expect(events.names().filter((name) => name === 'access.ended')).toHaveLength(1)
    })

    it('Ablehnen einer höheren Anfrage lässt den laufenden Zugriff stehen', () => {
      const access = register()
      access.grant(client, U, 'see')
      ask(access, codex(), 'control')
      access.decline(client, U)
      expect(ask(access, codex(), 'see')).toEqual({ ok: true, level: 'see' })
      expect(ask(access, codex(), 'control')).toEqual({ reason: 'no-access', askable: false })
    })

    it('weniger als erbeten erteilt: die Anfrage ist weg, der Rest gilt als abgelehnt', () => {
      const access = register()
      ask(access, codex(), 'control')
      access.grant(client, U, 'see')
      expect(access.overview(U).requests).toEqual([])
      expect(ask(access, codex(), 'see')).toEqual({ ok: true, level: 'see' })
      expect(ask(access, codex(), 'control')).toEqual({ reason: 'no-access', askable: false })
      expect(events.names()).toEqual(['access.requested', 'access.granted'])
    })

    it('overview nennt Zugriffe und Anfragen der Umgebung mit der Zeit der Anfrage', () => {
      preGranted = { '/u': { 'agent:minimap': 'control' } }
      const access = register()
      advance(500)
      ask(access, codex())
      access.grant(client, V, 'see')
      expect(access.overview(U)).toEqual({
        grants: [{ holder: agent, level: 'control', until: 'app', preGranted: true }],
        requests: [{ holder: client, level: 'see', since: 1_500 }]
      })
      expect(access.overview(V).grants).toEqual([
        { holder: client, level: 'see', until: 1_500 + 15 * MINUTE, preGranted: false }
      ])
    })

    it('overview nimmt je Halter die höhere Stufe aus Anfrage und Einstellung', () => {
      preGranted = { '/u': { 'client:codex-1': 'view' } }
      const access = register()
      access.grant(client, U, 'see')
      expect(access.overview(U).grants).toEqual([
        { holder: client, level: 'see', until: 1_000 + 15 * MINUTE, preGranted: false }
      ])
      preGranted = { '/u': { 'client:codex-1': 'control' } }
      expect(access.overview(U).grants).toEqual([{ holder: client, level: 'control', until: 'app', preGranted: true }])
    })

    it('ein Widerruf eines vorab erteilten Zugriffs nimmt ihn aus der Einstellung; neu vorab erteilt gilt er wieder', () => {
      preGranted = { '/u': { 'client:codex-1': 'see' } }
      const access = register()
      access.revoke(client, U)
      expect(written).toEqual([['/u', 'codex-1', undefined]])
      expect(ask(access, codex())).toEqual({ reason: 'access-revoked', askable: false })
      access.preGrant(client, U, 'see')
      expect(written.at(-1)).toEqual(['/u', 'codex-1', 'see'])
      expect(ask(access, codex())).toEqual({ ok: true, level: 'see' })
    })

    it('vorab auf „Aus“ gesetzt beendet den laufenden Zugriff des Halters in der Umgebung, nicht in anderen', () => {
      const access = register()
      access.grant(client, U, 'see')
      access.grant(client, V, 'see')
      access.preGrant(client, U, 'off')
      expect(ask(access, codex())).toEqual({ reason: 'access-revoked', askable: false })
      expect(access.overview(V).grants).toHaveLength(1)
      expect(written).toEqual([['/u', 'codex-1', 'off']])
    })

    it('vorab erteilt, was offen angefragt ist: die Anfrage geht', () => {
      const access = register()
      ask(access, codex(), 'see')
      access.preGrant(client, U, 'control')
      expect(access.overview(U).requests).toEqual([])
      // Die Einstellung hält jetzt, was `writePreGrant` schrieb.
      preGranted = { '/u': { 'client:codex-1': 'control' } }
      access.check({ caller: codex(), required: 'control', environment: U, pageIncluded: true })
      expect(access.overview(U).requests).toEqual([])
    })

    it('kennt Halter der Umgebung auch nach Ablehnen', () => {
      const access = register()
      ask(access, codex())
      access.decline(client, U)
      expect(access.holdersIn(U)).toEqual([client])
      expect(access.holdersIn(V)).toEqual([])
    })

    it('Alle beenden beendet jeden Zugriff der Umgebung und keinen der anderen', () => {
      preGranted = { '/u': { 'agent:minimap': 'see' } }
      const access = register()
      access.grant(client, U, 'control')
      access.grant(client, V, 'see')
      access.revokeAllIn(U)
      expect(access.overview(U).grants).toEqual([])
      expect(access.overview(V).grants).toHaveLength(1)
      expect(written).toEqual([['/u', 'minimap', undefined]])
    })

    it('Beenden und Alle beenden melden auch, wenn nur eine offene Anfrage wegfällt; Alle beenden nimmt die Anfragen', () => {
      const access = register()
      ask(access, codex())
      access.onChange(() => changes++)
      access.revoke(client, U)
      expect(changes).toBe(1)
      expect(access.overview(U).requests).toEqual([])
      const all = register()
      ask(all, codex())
      all.onChange(() => changes++)
      all.revokeAllIn(U)
      expect(changes).toBe(2)
      expect(all.overview(U).requests).toEqual([])
    })

    it('onChange hört Anfrage, Erteilen, Ablehnen, Ende nach Frist und vorab erteiltem Zugriff; abgemeldet nichts mehr', () => {
      const access = register()
      const stop = access.onChange(() => changes++)
      ask(access, codex())
      access.grant(client, U, 'see')
      advance(15 * MINUTE + 1)
      ask(access, codex(), 'control')
      access.decline(client, U)
      access.preGrant(agent, U, 'see')
      access.preGrantsChanged()
      expect(changes).toBe(7)
      stop.dispose()
      access.revoke(agent, U)
      expect(changes).toBe(7)
    })
  })
})
