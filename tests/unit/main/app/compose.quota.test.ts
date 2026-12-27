/** Das Kontingent je Konto im Zusammenbau (mehrere-konten/09): Quellen der Konten zur Laufzeit und das Ende eines Turns. */
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { compose } from '@src/main/app/compose'
import { composeStartupStatus } from '@src/main/app/provider-registry'
import { localEvents } from '@src/main/page/local-events'
import { createProviderRegistry } from '@src/main/providers'
import type { AccountPlace } from '@src/main/ports/agent-cli'
import { authHelp } from '@tests/fakes/claude-auth-help'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { sid } from '@tests/fakes/session-id'
import { fakeShell, parts, run, settle, useComposeFolder } from './compose-fakes'

useComposeFolder()

const PAGE = { id: 1 }
const windows = [{ minutes: 300, used: 40, resetsAt: null, reportedAt: 1 }]

it('fragt ein neues Konto ohne Neustart mit eigener Quelle ab und ein entferntes nicht mehr', async () => {
  const target = fakeShell()
  // Der Ordner ist ein echter Pfad dieses Systems.
  const host = parts(process.platform === 'win32' ? 'win32' : 'linux')
  const logged = host.logged()
  const accountAgent = ({ id }: AccountPlace) => ({
    ...logged.agentProvider,
    preferences: logged.sessionPreferences,
    id
  })
  const furtherQuota = vi.fn((id: string) => ({ id, read: async () => windows }))
  const composed = compose({ ...host, logged: () => ({ ...logged, accountAgent }), furtherQuota }, target.shell)
  try {
    await settle()
    const folder = join(run.folder, 'arbeit')
    const added = await target.invoke('accounts.add', PAGE, {
      provider: 'claude',
      name: 'Arbeit',
      folder,
      create: false
    })
    const { id } = (added as { account: { id: string } }).account
    expect(furtherQuota.mock.calls[0]?.[0]).toBe(id)
    expect(await target.invoke('providers.quota-ids', PAGE)).toContain(id)
    expect(await target.invoke('providers.quota', PAGE, { instanceId: id, age: 'cached' })).toEqual({
      instanceId: id,
      source: 'account',
      windows
    })
    expect(await target.invoke('accounts.remove', PAGE, { id })).toEqual({ removed: true })
    expect(await target.invoke('providers.quota-ids', PAGE)).not.toContain(id)
  } finally {
    composed.dispose()
  }
})

it('lehnt das Abmelden des ersten Kontos ab, solange dessen CLI eine Session kennt, auch ohne offenen Ordner (D9)', async () => {
  const target = fakeShell()
  const runClaude = async (args: readonly string[]) => ({
    exitCode: 0,
    stderr: '',
    stdout: args.includes('--help') ? authHelp() : JSON.stringify([])
  })
  const claudeTerminal = () => ({ file: 'claude', args: [], env: {}, startMarker: null })
  const host = parts('linux', { runClaude, claudeTerminal })
  const { agentProvider, ...logged } = host.logged()
  const listAgents = vi.fn(async () => ({ ok: true as const, value: [{ sessionId: sid('anderswo') }] as never }))
  const sessions = { ...agentProvider.sessions, listAgents }
  const composed = compose(
    { ...host, logged: () => ({ ...logged, agentProvider: { ...agentProvider, sessions } }) },
    target.shell
  )
  try {
    await settle()
    const request = { id: 'claude', action: 'sign-out', size: { cols: 80, rows: 24 }, connection: randomUUID() }
    expect(await target.invoke('accounts.login', PAGE, request)).toEqual({ reason: 'sessions-running', running: 1 })
  } finally {
    composed.dispose()
  }
})

it('meldet das Ende eines Turns an das Kontingent seines Kontos, bis die App endet', () => {
  const providers = createProviderRegistry()
  providers.register({ instanceId: 'claude:arbeit', native: fakeNativeProvider() })
  const turnEnded = vi.spyOn(providers.quota, 'turnEnded')
  const events = localEvents(vi.fn())
  const owned: { dispose?(): void }[] = []
  composeStartupStatus({
    ...({ platform: {}, cli: {}, log: {} } as Pick<
      Parameters<typeof composeStartupStatus>[0],
      'platform' | 'cli' | 'log'
    >),
    providers,
    broadcast: vi.fn(),
    locate: async () => ({ reason: 'program-missing' }),
    events,
    sessions: { accountOf: () => 'claude:arbeit' },
    own: (part) => {
      owned.push(part as { dispose?(): void })
      return part
    }
  })
  const payload = { sessionId: sid('a'), kind: 'cli', provider: 'claude', status: 'free' }
  const event = { name: 'session.status-changed', payload } as Parameters<typeof events.deliver>[0]
  events.deliver(event)
  expect(turnEnded.mock.calls).toEqual([['claude:arbeit']])
  for (const part of owned) part.dispose?.()
  events.deliver(event)
  expect(turnEnded).toHaveBeenCalledOnce()
})
