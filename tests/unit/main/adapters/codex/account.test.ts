import { beforeEach, expect, it, vi } from 'vitest'
import { codexAccount } from '@src/main/adapters/codex/account'
import { codexCalls, CODEX } from '@tests/fakes/codex-calls'
import { programsOver } from '@tests/fakes/programs'

type Done = (error: Error | null, output?: { stdout: string; stderr: string }) => void
const run = vi.hoisted(() => vi.fn<(file: string, args: string[], options: object, done: Done) => void>())
vi.mock('node:child_process', async (original) => ({ ...(await original<object>()), execFile: run }))

const HELP = `Codex CLI

Commands:
  exec    Run Codex non-interactively
  login   Manage login
  logout  Remove stored authentication credentials

Options:
  -h, --help
`

/** Ohne Fehler endet der Befehl mit 0; `stderr` ist dort, wohin die CLI ihren Stand schreibt. */
const answer = (stderr: string, code?: number | string) =>
  run.mockImplementation((_file, _args, _options, done) =>
    code === undefined
      ? done(null, { stdout: '', stderr })
      : done(Object.assign(new Error('Command failed'), { code, stderr }))
  )

function setup(environment: Record<string, string> = {}, help: string | undefined = HELP, file: string | null = CODEX) {
  const programs = programsOver({
    find: async () => (file === null ? undefined : { file }),
    help: async () => help
  })
  return codexAccount({ ...codexCalls({ programs, environment: () => environment }), programs })
}

beforeEach(() => void run.mockReset())

it('fragt `codex login status` mit der Umgebung der CLI und nennt deren CODEX_HOME', async () => {
  answer('Logged in using ChatGPT\n')
  const account = setup({ CODEX_HOME: '/anderswo', OPENAI_API_KEY: 'k' })
  expect(account.home()).toBeUndefined()
  expect(await account.signIn()).toBe('signed-in')
  expect(run.mock.lastCall?.slice(0, 3)).toMatchObject([
    CODEX,
    ['login', 'status'],
    { env: { CODEX_HOME: '/anderswo', OPENAI_API_KEY: 'k' } }
  ])
  expect(account.home()).toBe('/anderswo')
})

it('unterscheidet abgemeldet, API-Schlüssel, unlesbar und fehlend', async () => {
  answer('API key configured - sk-geheim***\n')
  expect(await setup().signIn()).toBe('signed-in')
  answer('Not logged in\n', 1)
  expect(await setup().signIn()).toBe('signed-out')
  answer('Error checking login status: kaputt\n', 1)
  expect(await setup().signIn()).toBeUndefined()
  answer('', 'ETIMEDOUT')
  expect(await setup().signIn()).toBeUndefined()
  expect(await setup({}, HELP, null).signIn()).toBe('unreachable')
})

it('bietet an, was die Hilfe der CLI nennt', async () => {
  expect(await setup().commands.options()).toEqual({ methods: ['subscription'], signOut: true })
  expect(await setup({}, 'Commands:\n  exec  login später\n\nOptions:\n  -h, --help\n').commands.options()).toEqual({
    methods: [],
    signOut: false
  })
  expect(await setup({}, undefined, null).commands.options()).toBeUndefined()
})

it('baut den Befehl für das Terminal ohne eigenes CODEX_HOME und ohne Token', async () => {
  const { commands } = setup({ HOME: '/home/a' })
  const signIn = await commands.command('codex', 'sign-in', 'subscription')
  expect(signIn).toMatchObject({ file: CODEX, args: ['login'], startMarker: null })
  if ('reason' in signIn) throw new Error(signIn.reason)
  expect(Object.keys(signIn.env)).not.toContain('CODEX_HOME')
  expect(Object.keys(signIn.env)).not.toContain('ACCESS_TOKEN')
  expect(await commands.command('codex', 'sign-out', 'subscription')).toMatchObject({ args: ['logout'] })
  const missing = await setup({}, HELP, null).commands.command('codex', 'sign-in', 'subscription')
  expect(missing).toEqual({ reason: 'program-missing' })
})
