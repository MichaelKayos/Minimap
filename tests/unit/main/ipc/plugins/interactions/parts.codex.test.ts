// Ticket agent-driven-interactions/41: der Codex-Adapter gegen einen simulierten App-Server über die echte lokale
// Werkzeugstrecke (Zusammenbau, Pipe, Token, MCP-Prozess als Kindprozess über stdio). Der simulierte Server startet
// `minimap-interactions` aus dem `config` des Threads, wie Codex 0.175.0 im Spike design-studio/06; die Werkzeuge
// ruft der Test als Agent im Thread. Ohne Nutzerkonto, ohne Netz, ohne `codex`-CLI und ohne `~/.codex`; der Nachweis
// mit der echten CLI bleibt in Ticket 25.
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import * as v from 'valibot'
import { createCodex } from '@src/main/adapters/codex/provider'
import type { InteractionLaunch } from '@src/main/ports/interaction-launch'
import { INTERACTIONS_SERVER } from '@src/shared/interactions/mcp'
import { nativeOpen, nativeResume, nativeStart } from '@src/shared/sessions/native-provider'
import type { NativeEvent } from '@src/shared/sessions/native-session'
import { fakeCodexBackend, FAKE_CODEX_MODEL, type FakeCodexOptions } from '@tests/fakes/codex-app-server'
import { bundleServer, removeServer, SERVER_SCRIPT } from '../../../interaction-mcp/server-bundle.testutil'
import { interactionId, sameQuestion, startApp, until, watched, type App } from './parts.testutil'

const SESSION = 'cccccccc-4141-4141-8141-414141414141'
const OTHER = 'dddddddd-4141-4141-8141-414141414141'
/** Ein Test startet echte Kindprozesse und wartet über die Pipe; die Frist liegt über ihrer Summe. */
const PROCESSES = 30_000
const WAITING = 'wait_for_response'
const PULL = ['turn/start', 'turn/steer', 'thread/resume', 'thread/start']
/** Der Codex-Adapter gilt nur unter Windows (`platformOs: 'windows'`, Ordnervergleich nach win32), wie die App ihn anbietet. */
const windows = describe.runIf(process.platform === 'win32')

const choice = {
  requestKey: 'pilot',
  title: 'Wer testet zuerst?',
  content: {
    type: 'choice',
    question: 'Wer soll zuerst testen?',
    options: [
      { id: 'pilot', label: 'Pilotteam' },
      { id: 'all', label: 'Alle Nutzer' }
    ]
  }
}

let app: App
const disposers: (() => Promise<void>)[] = []
beforeAll(async () => {
  await bundleServer()
  expect(SERVER_SCRIPT).toMatch(/server\.mjs$/)
}, 60_000)
afterAll(() => removeServer())
afterEach(async () => {
  for (const dispose of disposers.splice(0)) await dispose()
  await app.dispose()
})

/** Zählt die Vorbereitungen der Läufe, die der Adapter anfordert. */
function counted(launch: InteractionLaunch) {
  const runs: string[] = []
  return {
    runs,
    launch: { prepare: (run) => (runs.push(run.principal ?? 'ohne'), launch.prepare(run)) } satisfies InteractionLaunch
  }
}

/** Ein Codex-Adapter mit simuliertem Server und der Vorbereitung der App. */
function codex(options: FakeCodexOptions & { launch?: boolean } = { interactions: true }) {
  if (!app.launch) throw new Error('Kein MCP-Prozess in diesem Build')
  const fake = fakeCodexBackend(options)
  const prepared = counted(app.launch)
  const events: NativeEvent[] = []
  const provider = createCodex(fake.backend, options.launch === false ? undefined : prepared.launch)
  disposers.push(async () => {
    provider.dispose()
    await fake.shutdown()
  })
  const open = (sessionId = SESSION) =>
    provider.open(v.parse(nativeOpen, { sessionId, accountId: 'one', cwd: app.projects.eins }), (event) =>
      events.push(event)
    )
  const turn = (runId: string, sessionId = SESSION) =>
    provider.start(
      v.parse(nativeStart, {
        sessionId,
        runId,
        prompt: 'Frag den Nutzer.',
        references: [],
        config: { cwd: app.projects.eins, model: FAKE_CODEX_MODEL, profile: 'read-only', effort: 'low' }
      })
    )
  const support = async (sessionId = SESSION) => {
    const read = await provider.capabilities(v.parse(nativeOpen.entries.sessionId, sessionId))
    return 'value' in read ? read.value.features.interactions : read.reason
  }
  return { fake, provider, prepared, events, open, turn, support }
}

function threadId(snapshot: Awaited<ReturnType<ReturnType<typeof codex>['open']>>): string {
  if (!('value' in snapshot)) throw new Error(snapshot.reason)
  return snapshot.value.threadId
}

windows.each([
  {
    name: 'Quick',
    input: choice,
    reply: (id: ReturnType<typeof interactionId>) => app.answerQuick(id, 'pilot', 'antwort-41'),
    payload: { optionId: 'pilot' }
  },
  {
    name: 'Custom',
    input: sameQuestion,
    reply: (id: ReturnType<typeof interactionId>) => app.answer(id, 'side', 'antwort-41'),
    payload: { layout: 'side' }
  }
] as const)('$name über den Codex-Adapter', ({ input, reply, payload }) => {
  it(
    'durchläuft die Teststrecke: Server im Thread, bestätigte Fähigkeit, Antwort nur an den Codex-Absender',
    async () => {
      app = await startApp()
      const one = codex()
      expect(await one.open()).toMatchObject({ value: { phase: 'free' } })
      const server = one.fake.latest()!
      const start = server.received.find((each) => each.method === 'thread/start')
      // Nur dieser Server, nur seine Werkzeuge, Token nur in env; Status erst nach dem Binden und mit Namen.
      expect(start?.params['config']).toEqual({ mcp_servers: { [INTERACTIONS_SERVER]: expect.any(Object) } })
      expect(JSON.stringify(start?.params['config'])).toContain('"default_tools_approval_mode":"approve"')
      expect(server.methods.slice(-2)).toEqual(['thread/start', 'mcpServerStatus/list'])
      expect(server.received.at(-1)?.params).toMatchObject({ serverName: INTERACTIONS_SERVER })
      expect(await one.support()).toBe('confirmed')
      expect(one.prepared.runs).toEqual(['codex'])

      expect(await one.turn('zug-1')).toEqual({ value: true })
      const created = await server.call('create_interaction', input)
      expect(created.isError).toBe(false)
      const id = interactionId(created)
      expect(app.controller.book().interactions[id]?.owner).toMatchObject({ principal: 'codex', sessionId: SESSION })
      const waiting = watched(server.call(WAITING, { interactionId: id, afterSequence: 0, waitMs: 30_000 }))
      await until(() => app.calls.running(SESSION, WAITING) === 1)

      await reply(id)
      const answered = await waiting.promise
      expect(answered.structured).toMatchObject({
        interactionId: id,
        state: 'answered',
        cursor: 1,
        event: { interactionId: id, eventId: 'antwort-41', payload }
      })
      expect(app.snapshot(app.projects.eins, id).jobs).toMatchObject([
        { job: { eventId: 'antwort-41', recipient: `codex:${SESSION}` } }
      ])
      const read = await server.call('get_response', { interactionId: id, afterSequence: 0, ackThrough: 1 })
      expect(read.structured).toMatchObject({ acknowledged: 1, events: [{ eventId: 'antwort-41' }] })
      expect(app.snapshot(app.projects.eins, id).jobs).toEqual([])
      expect(app.errors).toEqual([])
    },
    PROCESSES
  )
})

windows('Codex-Adapter ohne Fähigkeit', () => {
  it(
    'ein Server ohne Qualifikation bekommt weder Grant noch config, und die Fähigkeit heißt nicht unterstützt',
    async () => {
      app = await startApp()
      const one = codex({})
      expect(await one.open()).toMatchObject({ value: { phase: 'free' } })
      const server = one.fake.latest()!
      expect(one.prepared.runs).toEqual([])
      expect(server.received.find((each) => each.method === 'thread/start')?.params).not.toHaveProperty('config')
      expect(server.methods).not.toContain('mcpServerStatus/list')
      expect(server.connected).toBe(false)
      expect(await one.support()).toBe('unsupported')
      expect(app.errors).toEqual([])
    },
    PROCESSES
  )

  it('ohne Vorbereitung der App bleibt auch ein qualifizierter Server ohne Fähigkeit', async () => {
    app = await startApp()
    const one = codex({ interactions: true, launch: false })
    await one.open()
    expect(one.fake.latest()!.received.find((each) => each.method === 'thread/start')?.params).not.toHaveProperty(
      'config'
    )
    expect(await one.support()).toBe('unsupported')
    const read = await one.provider.capabilities()
    expect('value' in read && read.value.features.interactions).toBe('unsupported')
  })

  it(
    'übergeht der Thread den Server, endet das Token sofort und die Fähigkeit heißt nicht unterstützt',
    async () => {
      app = await startApp()
      const one = codex({ interactions: true, ignoresServers: true })
      await one.open()
      expect(one.prepared.runs).toEqual(['codex'])
      expect(one.fake.latest()!.methods).toContain('mcpServerStatus/list')
      expect(await one.support()).toBe('unsupported')
      expect(app.errors).toEqual(['missing'])
    },
    PROCESSES
  )
})

windows('Abrufweg und Schreiber', () => {
  it(
    'ohne Push: die Antwort wartet gespeichert, Minimap weckt keinen Zug, ein späterer Zug holt sie ab',
    async () => {
      app = await startApp()
      const one = codex()
      await one.open()
      const server = one.fake.latest()!
      await one.turn('zug-1')
      const id = interactionId(await server.call('create_interaction', sameQuestion))
      // Der Agent wartet begrenzt, bekommt `pending` und beendet seinen Zug.
      const pending = await server.call(WAITING, { interactionId: id, afterSequence: 0, waitMs: 50 })
      expect(pending.structured).toMatchObject({ interactionId: id, state: 'pending', cursor: 0 })
      server.complete()
      await until(() => one.events.some((event) => event.kind === 'completed'))
      const before = [...server.methods]

      expect(await app.answer(id, 'top', 'spaet-41')).toMatchObject({ sent: { delivery: 'stored' } })
      await new Promise((done) => setTimeout(done, 100))
      // Kein Zug, kein Lenken, kein Fortsetzen und keine zweite Instanz: Codex erfährt nichts von selbst.
      expect(server.methods.slice(before.length).filter((method) => PULL.includes(method))).toEqual([])
      expect(one.fake.servers).toHaveLength(1)
      expect(app.snapshot(app.projects.eins, id).jobs).toMatchObject([
        { job: { eventId: 'spaet-41', recipient: `codex:${SESSION}`, state: 'stored' } }
      ])

      // Der nächste Zug, den der Nutzer startet, ruft ab und bestätigt.
      expect(await one.turn('zug-2')).toEqual({ value: true })
      const read = await server.call('get_response', { interactionId: id, afterSequence: 0, ackThrough: 1 })
      expect(read.structured).toMatchObject({
        acknowledged: 1,
        events: [{ eventId: 'spaet-41', payload: { layout: 'top' } }]
      })
      expect(app.snapshot(app.projects.eins, id).jobs).toEqual([])
      expect(app.errors).toEqual([])
    },
    PROCESSES
  )

  it(
    'ein zweiter Schreiber auf denselben Thread bekommt weder Thread noch Grant, ein zweiter Zug kein zweites Token',
    async () => {
      app = await startApp()
      const claims = new Set<string>()
      const one = codex({ interactions: true, claims })
      const thread = threadId(await one.open())
      expect(await one.turn('zug-1')).toEqual({ value: true })

      // Dieselbe Session noch einmal im selben Adapter, ein zweiter Zug, solange einer läuft.
      expect(await one.open()).toEqual({ reason: 'busy' })
      expect(await one.turn('zug-2')).toEqual({ reason: 'busy' })

      // Ein zweiter Adapter (wie ein zweiter Prozess) will denselben Thread fortsetzen.
      const two = codex({ interactions: true, claims })
      const resumed = await two.provider.resume(
        v.parse(nativeResume, {
          sessionId: OTHER,
          accountId: 'one',
          cwd: app.projects.eins,
          threadId: thread,
          sequence: 0,
          lastRun: null
        }),
        () => undefined
      )
      expect(resumed).toEqual({ reason: 'busy' })
      expect(two.fake.latest()!.methods).not.toContain('thread/resume')
      expect(two.prepared.runs).toEqual([])
      expect(one.prepared.runs).toEqual(['codex'])

      // Der erste Schreiber arbeitet unverändert weiter.
      const created = await one.fake.latest()!.call('create_interaction', choice)
      expect(created.isError).toBe(false)
      expect(app.errors).toEqual([])
    },
    PROCESSES
  )

  it(
    'ohne Provider bleiben lokale Seiten nutzbar: Liste, Öffnen, Auswahl und Senden nach dem Ende der Session',
    async () => {
      app = await startApp()
      const one = codex()
      await one.open()
      const id = interactionId(await one.fake.latest()!.call('create_interaction', choice))
      expect(await one.provider.close(v.parse(nativeOpen.entries.sessionId, SESSION))).toEqual({ value: true })
      one.provider.dispose()
      expect(one.fake.latest()!.closed).toBe(true)

      expect(app.frame.items(app.projects.eins).map((item) => item.interactionId)).toEqual([id])
      expect(await app.answerQuick(id, 'all', 'ohne-provider')).toMatchObject({ sent: { delivery: 'stored' } })
      expect(app.snapshot(app.projects.eins, id).book?.state).toBe('answered')
      expect(app.errors).toEqual([])
    },
    PROCESSES
  )
})
