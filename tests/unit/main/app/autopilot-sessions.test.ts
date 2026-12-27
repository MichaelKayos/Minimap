import { jsonNativeHistory } from '@src/main/adapters/app-data/native-history'
import { expect, it, vi } from 'vitest'
import { autopilotSessions } from '@src/main/app/autopilot-parts'
import { startTicketUnattended } from '@src/main/autopilot/start-ticket'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import { createNativeSessions } from '@src/main/sessions'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { session, ticket } from '../../builders'
import {
  environment,
  put,
  started,
  startDependencies,
  TICKET,
  ticketText,
  useStartWorld,
  worktree
} from '../autopilot/start-ticket-world'

useStartWorld()

it.each(['Vorbereitung', 'letzten Session-Abfrage'])(
  'hält bei neuer Verknüpfung im Hauptordner während der %s',
  async (when) => {
    const { native, terminal, activity, rows } = setup()
    const opened = await native.open(environment)
    if ('reason' in opened) throw Error(opened.reason)
    const original = `---\nsessions: ["terminal"]\n---\n\n${ticketText()}`
    await put(environment, TICKET, original)
    await put(worktree, TICKET, original)
    const link = () =>
      put(
        environment,
        TICKET,
        original.replace('["terminal"]', JSON.stringify(['terminal', opened.value.snapshot.sessionId]))
      )
    const cli = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps } = startDependencies(cli, {
      existing: worktree,
      prepare: async () => {
        if (when === 'Vorbereitung') await link()
        else
          terminal.environmentSessions.mockImplementationOnce(async () => {
            await link()
            return rows
          })
        return { ok: true }
      }
    })
    deps.ticketAvailable = activity.ticketAvailable
    expect(await startTicketUnattended(deps, environment, TICKET, { prepare: true })).toHaveProperty('reason')
    expect(cli).not.toHaveBeenCalled()
    native.dispose()
  }
)

function setup() {
  const rows = [session({ id: 'terminal', status: 'ended', location: 'nowhere' })]
  const terminal = {
    statusKnown: vi.fn(() => true),
    environmentSessions: vi.fn(async () => rows),
    onListed: vi.fn(() => ({ dispose: vi.fn() }))
  }
  const data = nativeAppData()
  const provider = fakeNativeProvider('wait')
  const native = createNativeSessions(jsonNativeHistory(data), provider, fakeNativeFolders())
  const activity = autopilotSessions(terminal, native.overview)
  return { rows, terminal, native, activity, data, provider }
}

it('verknüpft die echten Änderungen der nativen Übersicht mit der Terminal-Liste und meldet beide ab', async () => {
  const { terminal, native, activity, provider } = setup()
  const start = vi.spyOn(provider, 'start')
  const changed = vi.fn()
  const listener = activity.onListed(changed)
  const open = await native.open(environment)
  if ('reason' in open) throw Error(open.reason)
  expect(changed).toHaveBeenCalledWith(environment)
  const id = open.value.snapshot.sessionId
  const linked = ticket({ sessions: [id] })
  expect(await activity.sessionsOf(environment)).toMatchObject([
    { id: 'terminal' },
    { id, kind: 'native', status: 'free' }
  ])
  expect(await activity.ticketAvailable(environment, linked)).toBe(false)
  const found = native.find(environment, id)
  if ('reason' in found) throw Error(found.reason)
  changed.mockClear()
  await found.value.close()
  expect(changed).toHaveBeenCalledWith(environment)
  expect(await activity.ticketAvailable(environment, linked)).toBe(true)
  expect(await activity.sessionsOf(environment)).toMatchObject([{ id: 'terminal' }, { id, status: 'ended' }])
  expect(start).not.toHaveBeenCalled()
  listener.dispose()
  changed.mockClear()
  native.overview.changed(environment)
  expect(changed).not.toHaveBeenCalled()
  expect(terminal.onListed.mock.results[0]?.value.dispose).toHaveBeenCalledOnce()
  native.dispose()
})

it('hält eine abgerissene native Session auch nach dem Neustart', async () => {
  const { native, data, terminal, provider } = setup()
  const result = await native.open(environment)
  if ('reason' in result) throw Error(result.reason)
  const sessionId = result.value.snapshot.sessionId
  const found = native.find(environment, sessionId)
  if ('reason' in found) throw Error(found.reason)
  await found.value.start({
    sessionId,
    commandId: 'one',
    prompt: 'Test',
    references: [],
    options: { profile: 'read-only', effort: null, model: 'm' }
  })
  native.dispose()
  const restored = createNativeSessions(jsonNativeHistory(data), provider, fakeNativeFolders())
  const activity = autopilotSessions(terminal, restored.overview)
  expect(await activity.ticketAvailable(environment, ticket({ sessions: [sessionId] }))).toBe(false)
  expect((await activity.sessionsOf(environment))?.at(-1)?.location).toBeUndefined()
  restored.dispose()
})

it('hält bei unbekannter Liste, unlesbarer Übersicht und mehrdeutiger Kennung', async () => {
  const { terminal, native, activity, rows } = setup()
  terminal.statusKnown.mockReturnValueOnce(false)
  expect(await activity.sessionsOf(environment)).toBeUndefined()
  vi.spyOn(native.overview, 'list').mockReturnValueOnce({ revision: 1, unavailable: true, sessions: [] })
  expect(await activity.sessionsOf(environment)).toBeUndefined()
  const result = await native.open(environment)
  if ('reason' in result) throw Error(result.reason)
  rows.push(session({ id: result.value.snapshot.sessionId }))
  expect(await activity.sessionsOf(environment)).toBeUndefined()
  native.dispose()
})

it.each(['native', 'terminal'] as const)(
  'prüft vor dem CLI-Aufruf erneut, wenn die verknüpfte Session während der Vorbereitung aktiv wird (%s)',
  async (kind) => {
    const { rows, terminal, native, activity } = setup()
    const row = rows[0]!
    const chats = vi.spyOn(native.overview, 'list')
    if (kind === 'native') {
      rows.pop()
      row.kind = kind
      chats.mockImplementation(() => ({ revision: 1, sessions: [row] }))
    }
    await put(environment, TICKET, `---\nsessions: ["${row.id}"]\n---\n\n${ticketText()}`)
    const cli = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps, prepare } = startDependencies(cli, {
      prepare: async () => {
        row.status = 'free'
        row.location = 'app'
        row.cwd = environment
        return { ok: true }
      }
    })
    const dispose = vi.fn()
    deps.claimAutomationFolder = async () => ({ dispose })
    deps.ticketAvailable = activity.ticketAvailable
    expect(await startTicketUnattended(deps, environment, TICKET)).toMatchObject({ reason: 'start-failed', worktree })
    expect(prepare).toHaveBeenCalledOnce()
    expect(terminal.environmentSessions).toHaveBeenLastCalledWith(environment, { fresh: true })
    expect(cli).not.toHaveBeenCalled()
    expect(dispose).toHaveBeenCalledOnce()
    row.status = 'ended'
    row.location = 'nowhere'
    deps.worktrees.ticketWorktree = async () => worktree
    expect(await startTicketUnattended(deps, environment, TICKET)).toHaveProperty('sessionId')
    expect(cli).toHaveBeenCalledOnce()
    native.dispose()
  }
)

it('nennt ohne bekannten Status nur die Chats der App, ohne lesbare Übersicht nichts (workflows/28)', async () => {
  const { native, activity, terminal } = setup()
  const open = await native.open(environment)
  if ('reason' in open) throw Error(open.reason)
  terminal.statusKnown.mockReturnValue(false)
  expect(await activity.sessionsOf(environment)).toBeUndefined()
  expect(activity.chatsOf(environment)).toMatchObject([{ id: open.value.snapshot.sessionId, kind: 'native' }])
  vi.spyOn(native.overview, 'list').mockReturnValue({ revision: 1, sessions: [], unavailable: true })
  expect(activity.chatsOf(environment)).toBeUndefined()
  native.dispose()
})
