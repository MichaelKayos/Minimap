/**
 * Anhängen über den Startdienst (`claude.terminal`, cli-aufrufe/45): Die Route klärt vor der PTY, was `claude attach`
 * nicht abwarten kann, und gibt es dem Befehl mit.
 */
import { expect, it, vi } from 'vitest'
import { claudeAccounts } from '@src/main/adapters/claude-account'
import { createCliCalls } from '@src/main/cli-calls'
import type { AgentCli } from '@src/main/ports/agent-cli'
import type { PathOverrides } from '@src/shared/cli-calls/types'
import { fakePage } from '@tests/fakes/connection'
import { programsOver } from '@tests/fakes/programs'
import { aid, sid } from '@tests/fakes/session-id'
import { world } from './terminal-route-harness'

function calls(extra: readonly string[]) {
  const cli: AgentCli = {
    spawn: async () => ({ exitCode: 0, stderr: '' }),
    terminal: (plan) => ({ file: 'claude', args: [...plan.args], env: { ...plan.env }, startMarker: null })
  }
  const programs = programsOver({
    find: async () => ({ file: '/bin/claude' }),
    help: async () => 'Usage: claude [options]\n  --add-dir <dirs>\n'
  })
  const stored = (path: string): PathOverrides => (path === 'claude.terminal' ? { extra } : {})
  return createCliCalls(cli, stored, undefined, programs)
}
const page = () => ({ ...fakePage(1), isClosed: () => false, send: vi.fn() })

it('ein unbekanntes Zusatzargument hängt nicht an und nennt flag-unknown', async () => {
  const app = world(undefined, calls(['--erfunden']))
  app.sessions.listedNow.mockResolvedValue({ attachId: aid('kurz') })
  expect(await app.attach(sid('s'), page())).toEqual({
    ok: false,
    failure: { kind: 'flag-unknown', message: 'Flag unbekannt' }
  })
  expect(app.ptys.spawned).toEqual([])
})

it('ein bekanntes hängt an', async () => {
  const app = world(undefined, calls(['--add-dir', '../docs']))
  app.sessions.listedNow.mockResolvedValue({ attachId: aid('kurz') })
  expect(await app.attach(sid('s'), page())).toEqual({ ok: true, attached: true })
  expect(app.ptys.last().request.args).toEqual(expect.arrayContaining(['attach', 'kurz', '--add-dir', '../docs']))
})

/** Ein weiteres Konto neben dem ersten; `registered`: Es ist noch eingetragen. */
function withAccount(registered: boolean) {
  const accounts = claudeAccounts()
  accounts.bind({
    accessOf(id) {
      if (id === 'claude') return { folder: '/home/a/.claude', inherited: true }
      return registered ? { folder: '/konten/arbeit', inherited: false } : undefined
    },
    admit: () => undefined,
    readable: () => true,
    reachable: async () => true
  })
  const place = () => ({ account: 'claude:arbeit', attachId: aid('fern') })
  const app = world(undefined, accounts.calls(calls([]), 'claude'), place)
  app.sessions.listedNow.mockResolvedValue({ attachId: aid('kurz') })
  return app
}

it('hängt im Ordner des Kontos an, unter der ID, die dessen CLI kennt (mehrere-konten/04)', async () => {
  const app = withAccount(true)
  expect(await app.attach(sid('s'), page())).toEqual({ ok: true, attached: true })
  const { args, env } = app.ptys.last().request
  expect(args).toEqual(['attach', 'fern'])
  expect(env).toMatchObject({ CLAUDE_CONFIG_DIR: '/konten/arbeit' })
})

it('hängt bei einem entfernten Konto nicht an, auch nicht im ersten', async () => {
  const app = withAccount(false)
  expect(await app.attach(sid('s'), page())).toEqual({
    ok: false,
    failure: { kind: 'account-missing', message: 'Konto fehlt' }
  })
  expect(app.ptys.spawned).toEqual([])
})
