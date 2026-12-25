/**
 * Aufzeichnung des heutigen Texts (cli-aufrufe/14): Antwort an eine angehaltene Hintergrundsession
 * (`resume` in `claude-provider/background-turns.ts`): `claude --bg --resume <id> -- <antwort>`. Abgegriffen am Ersatz
 * von `print`; aufgezeichnet wird die Liste der Argumente. Seit cli-aufrufe/20 über den Kodierer `terminal`:
 * Einzelwortschutz, Steuerzeichen entfernt, Windows-Zeilenenden `\n`.
 */
import { expect, it } from 'vitest'
import { createBackgroundTurns } from '@src/main/adapters/claude-provider/background-turns'
import type { ClaudeTurnSettings } from '@src/main/adapters/claude-provider/turn-settings'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import { attachIdFrom } from '@src/shared/claude/claude-cli'
import { sid } from '@tests/fakes/session-id'
import { expectGolden } from '@tests/unit/shared/prompts/golden'
import { cliCallsOver } from '@tests/fakes/cli-calls'

const sessionId = sid('19f86d5c-9505-40a8-b0bd-ad153110bcac')

async function argsOf(answer: string) {
  const calls: (readonly string[])[] = []
  const print: NonNullable<ClaudeProcess['printClaude']> = async (args, _options, stdout) => {
    if (args.includes('auth')) {
      stdout(JSON.stringify({ loggedIn: true, authMethod: 'claude.ai', apiProvider: 'firstParty' }))
      return { exitCode: 0, stderr: '' }
    }
    calls.push(args)
    stdout('backgrounded · 19f86d5c')
    return { exitCode: 0, stderr: '' }
  }
  const policy = {
    available: async () => true,
    savedBackgroundOptions: async () => ({ value: { stopped: true } })
  } as unknown as ClaudeTurnSettings
  const turns = createBackgroundTurns(cliCallsOver(print), policy)
  const result = await turns.resume(sessionId, attachIdFrom('19f86d5c')!, '/projekt', answer, async () => true)
  expect(result).toHaveProperty('value')
  expect(calls).toHaveLength(1)
  return calls[0]
}

it('Antwort mit Strich am Anfang und mehreren Zeilen', async () => {
  expectGolden('bg-reply/antwort.en.json', await argsOf('--etwas\nAntwort mit & und Leerzeichen'))
})

it('einzelnes Wort', async () => {
  expectGolden('bg-reply/einzelwort.en.json', await argsOf('ja'))
})

it('eingefügte Terminalausgabe: Windows-Zeilenenden und Escape', async () => {
  expectGolden('bg-reply/terminalausgabe.en.json', await argsOf('\u001b[32mgrün\u001b[0m\r\nweiter'))
})
