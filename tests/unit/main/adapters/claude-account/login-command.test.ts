import { expect, it } from 'vitest'
import { claudeLoginCommands } from '@src/main/adapters/claude-account/login-command'
import { authHelp, loginHelp } from '@tests/fakes/claude-auth-help'
import { cliCallsOn } from '@tests/fakes/cli-calls'

const MINUTE = 60_000

function setup(help: { auth: string; login: string; code?: number }) {
  const asked: string[][] = []
  const calls = cliCallsOn({
    runClaude: async (args: readonly string[]) => {
      asked.push([...args])
      return { exitCode: help.code ?? 0, stdout: args.includes('login') ? help.login : help.auth, stderr: '' }
    },
    claudeTerminal: (args: readonly string[]) => ({ file: 'claude', args: [...args], env: {}, startMarker: null })
  } as never)
  let now = 0
  const commands = claudeLoginCommands(
    calls,
    () => calls,
    () => now
  )
  return { asked, commands, help, pass: (ms: number) => (now += ms) }
}

it('fragt nur die Hilfe, nie die Version, und merkt sich eine vollständige Antwort einige Minuten', async () => {
  const { asked, commands, help, pass } = setup({ auth: authHelp(), login: loginHelp() })
  const both = { methods: ['subscription', 'console'], signOut: true }
  expect(await Promise.all([commands.options(), commands.options()])).toEqual([both, both])
  expect(asked).toEqual([
    ['auth', '--help'],
    ['auth', 'login', '--help']
  ])
  help.login = loginHelp(false)
  pass(4 * MINUTE)
  expect(await commands.options()).toEqual(both)
  pass(2 * MINUTE)
  expect(await commands.options()).toEqual({ methods: ['subscription'], signOut: true })
})

it('fragt nach einer Aktualisierung der CLI neu, wenn vorher ein Befehl fehlte', async () => {
  const { commands, help } = setup({ auth: authHelp(['status']), login: loginHelp() })
  expect(await commands.options()).toEqual({ methods: [], signOut: false })
  help.auth = authHelp()
  expect(await commands.options()).toMatchObject({ signOut: true })
})

it('weiß nichts, wenn die Hilfe leer ist oder mit einem Fehler endet', async () => {
  expect(await setup({ auth: '', login: '' }).commands.options()).toBeUndefined()
  expect(await setup({ auth: authHelp(), login: loginHelp(), code: 1 }).commands.options()).toBeUndefined()
})

it('baut den Befehl je Aktion und Art; `--console` nur beim Anmelden über die Console', async () => {
  const { commands } = setup({ auth: authHelp(), login: loginHelp() })
  const argsOf = async (...input: Parameters<typeof commands.command>) => {
    const command = await commands.command(...input)
    return 'reason' in command ? command.reason : command.args
  }
  expect(await argsOf('claude', 'sign-in', 'subscription')).toEqual(['auth', 'login'])
  expect(await argsOf('claude', 'sign-in', 'console')).toEqual(['auth', 'login', '--console'])
  expect(await argsOf('claude', 'sign-out', 'console')).toEqual(['auth', 'logout'])
})
