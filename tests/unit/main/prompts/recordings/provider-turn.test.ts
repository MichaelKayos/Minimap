/**
 * Aufzeichnung des Agenten-Turns (cli-aufrufe/14, 17): Die Entscheidung `turn.decision` kommt aus dem Katalog in der
 * Sprache der App (`createPrompts`), `composeTurnPrompt` setzt sie vor den Prompt. Claude bekommt den Text auf stdin
 * (`claude-provider/turns.ts`), Antigravity als `--print=<text>` (`gemini-provider/turns.ts`), beide mit
 * `--json-schema` aus `DECISION_JSON`. Englisch unverändert seit 14; Deutsch neu mit 17 (P2, Q14).
 * Nur kurze ASCII-Fälle: Das Kürzen prüft `tests/unit/shared/prompts/compose.test.ts`.
 */
import { jsonCallFiles } from '@src/main/adapters/app-data/call-files'
import { describe, expect, it } from 'vitest'
import { claudeTurns } from '@src/main/adapters/claude-provider/turns'
import { geminiTurns, type GeminiPrintRunner } from '@src/main/adapters/gemini-provider/turns'
import { createPrompts } from '@src/main/prompts'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import type { TurnInput } from '@src/shared/agent-provider'
import { absolutePath } from '@src/shared/brands'
import { LANGUAGES, type Language } from '@src/shared/i18n'
import { DECISION_JSON } from '@src/shared/prompts/compose'
import { sid } from '@tests/fakes/session-id'
import { expectGolden } from '@tests/unit/shared/prompts/golden'
import { cliCallsOver } from '@tests/fakes/cli-calls'
import { createCliCalls } from '@src/main/cli-calls'

const prompt = 'Role:\nReview the change.\n\nAssignment from human:owner:\nCheck the login form.'

const input: TurnInput = {
  cwd: absolutePath('/projekt'),
  threadId: 'thread-1',
  agentId: 'reviewer',
  deliveryId: 'delivery-1',
  runId: 'run-1',
  session: { kind: 'new', id: sid('11111111-1111-4111-8111-111111111111') },
  prompt,
  capabilityProfile: 'read-only',
  deadline: Date.now() + 60_000
}

/** Der Dienst der Prompttexte ohne Abweichungen, in der Sprache `language`. */
function promptsIn(language: Language) {
  const appData = {
    readChecked: () => ({ ok: true as const, value: {} }),
    update: () => {}
  }
  return createPrompts({
    file: jsonCallFiles(appData).prompts,
    language: () => language,
    log: { info: () => {}, warn: () => {} }
  })
}

/** stdin von `claude -p`, abgegriffen am Ersatz für den Prozess. */
async function claudeStdin(language: Language) {
  const calls: { args: readonly string[]; stdin: string }[] = []
  const print: NonNullable<ClaudeProcess['printClaude']> = async (args, options, stdout) => {
    calls.push({ args, stdin: options.stdin })
    if (args.includes('auth')) stdout(JSON.stringify({ loggedIn: true, authMethod: 'claude.ai' }))
    return { exitCode: 0, stderr: '' }
  }
  const policy = { available: async () => true, permissions: async () => ({}) }
  const prompts = promptsIn(language)
  const turns = claudeTurns(cliCallsOver(print), policy, (id) => prompts.text(id))
  for await (const _ of turns.startTurn(input, new AbortController().signal));
  expect(calls).toHaveLength(2)
  const { args, stdin } = calls[1]!
  expect(args[args.indexOf('--json-schema') + 1]).toBe(DECISION_JSON)
  return stdin
}

/** Das Argument `--print=…`, abgegriffen am Ersatz für den Prozess, wie `gemini-provider/turns.test.ts`. */
async function agyPrintArgument(language: Language) {
  const calls: (readonly string[])[] = []
  const print: GeminiPrintRunner = async (_binary, args) => {
    calls.push(args)
    return { exitCode: 1, stderr: '' }
  }
  const prompts = promptsIn(language)
  const turns = geminiTurns({
    launch: createCliCalls,
    findBinary: async () => '/opt/agy',
    authStatus: async () => 'signed-in',
    print,
    promptText: (id) => prompts.text(id)
  })
  for await (const _ of turns.startTurn(input, new AbortController().signal));
  expect(calls).toHaveLength(1)
  expect(calls[0]).toContain(`--json-schema=${DECISION_JSON}`)
  return calls[0]!.find((arg) => arg.startsWith('--print='))
}

describe.each(LANGUAGES)('App-Sprache %s', (language) => {
  it('Text auf stdin von Claude', async () => {
    expectGolden(`provider-turn/claude-stdin.${language}.txt`, await claudeStdin(language))
  })

  it('Wert von --print= bei Antigravity', async () => {
    expectGolden(`provider-turn/agy-print.${language}.txt`, await agyPrintArgument(language))
  })
})

it('Schema der Entscheidung für --json-schema', () => {
  const schema: unknown = JSON.parse(DECISION_JSON)
  expect(JSON.stringify(schema)).toBe(DECISION_JSON)
  expectGolden('provider-turn/decision-schema.en.json', schema)
})
