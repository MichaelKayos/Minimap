/**
 * Die Entscheidung der Agenten-Turns aus dem echten Zusammenbau (cli-aufrufe/56): Claude und Antigravity bekommen den
 * Text mit eingesetzten Bausteinen, wie jeder andere Weg. Der Zusammenbau gibt den Anbietern ihre Texte; die echten
 * Turns laufen damit gegen einen Ersatz des Prozesses.
 */
import { expect, it, vi } from 'vitest'
import type * as ClaudeTurns from '@src/main/adapters/claude-provider/turns'
import type * as GeminiTurns from '@src/main/adapters/gemini-provider/turns'
import type { AgentTurns } from '@src/main/ports/agent-provider'
import type { TurnInput } from '@src/shared/agent-provider'
import { jsonCallFiles } from '@src/main/adapters/app-data/call-files'
import { createPrompts } from '@src/main/prompts'
import { absolutePath } from '@src/shared/brands'
import { PROMPT_CATALOGUE } from '@src/shared/prompts/catalogue'
import { agyCalls } from '@tests/fakes/agy-calls'
import { memoryAppData } from '@tests/fakes/app-data'
import { cliCallsOver } from '@tests/fakes/cli-calls'
import { sid } from '@tests/fakes/session-id'
import { parts } from './compose-fakes'

const given = vi.hoisted(() => ({ claude: vi.fn(), gemini: vi.fn() }))
// Electron gibt es im Test nicht; die Bausteine fassen es beim Laden nicht an.
vi.mock('electron', () =>
  Object.fromEntries(
    'app clipboard dialog ipcMain Menu nativeImage net protocol safeStorage session shell'
      .split(' ')
      .map((name) => [name, {}])
  )
)
vi.mock('@src/main/adapters/claude-provider/turns', async (original) => {
  const real = await original<typeof ClaudeTurns>()
  given.claude.mockImplementation(real.claudeTurns)
  return { ...real, claudeTurns: given.claude }
})
vi.mock('@src/main/adapters/gemini-provider/turns', async (original) => {
  const real = await original<typeof GeminiTurns>()
  given.gemini.mockImplementation(real.geminiTurns)
  return { ...real, geminiTurns: given.gemini }
})
const { hostParts } = await import('@src/main/app/host-parts')
const { claudeTurns } = await vi.importActual<typeof ClaudeTurns>('@src/main/adapters/claude-provider/turns')
const { geminiTurns } = await vi.importActual<typeof GeminiTurns>('@src/main/adapters/gemini-provider/turns')

const input: TurnInput = {
  cwd: absolutePath('/projekt'),
  threadId: 'thread-1',
  agentId: 'reviewer',
  deliveryId: 'delivery-1',
  runId: 'run-1',
  session: { kind: 'new', id: sid('11111111-1111-4111-8111-111111111111') },
  prompt: 'Auftrag',
  capabilityProfile: 'read-only',
  deadline: Date.now() + 60_000
}
const { en } = PROMPT_CATALOGUE.texts
const catalogue = {
  ...PROMPT_CATALOGUE,
  texts: { ...PROMPT_CATALOGUE.texts, en: { ...en, 'turn.decision': 'Entscheide. {{block.untrusted}}' } }
}
const expected = 'Entscheide. ' + en['block.untrusted'] + '\n\nAuftrag'

async function drain(turns: AgentTurns) {
  for await (const _ of turns.startTurn(input, new AbortController().signal));
}

it('füllt einen Baustein in turn.decision für Claude und für Antigravity', async () => {
  const log = { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }
  const file = jsonCallFiles(memoryAppData().appData).prompts
  const prompts = createPrompts({ file, language: () => 'en', log, catalogue })
  const printing = { printClaude: vi.fn(async () => ({ reason: 'failed' as const })) }
  hostParts(parts('linux', printing).platform).logged(log, undefined, undefined, undefined, undefined, () => prompts)

  const stdin: string[] = []
  const claude = cliCallsOver(async (args, options, stdout) => {
    if (args.includes('auth')) stdout(JSON.stringify({ loggedIn: true, authMethod: 'claude.ai' }))
    else stdin.push(options.stdin)
    return { exitCode: 0, stderr: '' }
  })
  const policy = { available: async () => true, permissions: async () => ({}) }
  await drain(claudeTurns(claude, policy, given.claude.mock.lastCall![2]))
  expect(stdin).toEqual([expected])

  const args: string[] = []
  const agy = agyCalls({}, async (_binary, given) => {
    args.push(...given)
    return { exitCode: 1, stderr: '' }
  })
  const { promptText } = given.gemini.mock.lastCall![0]
  await drain(geminiTurns({ calls: agy, access: async () => 'signed-in', promptText }))
  expect(args).toContain('--print=' + expected)
})
