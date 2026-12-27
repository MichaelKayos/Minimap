/**
 * Aufzeichnung des heutigen Texts (cli-aufrufe/14): die abgeschlossene Prüfung von Claude ohne Werkzeuge
 * (`sealedReview` in `adapters/claude-native/sealed-review.ts`). Aufgezeichnet wird die Zeile auf stdin, abgegriffen
 * am Ersatz von `print` wie in `sealed-review.test.ts`; den Auftrag selbst baut die unabhängige Prüfung.
 */
import { expect, it } from 'vitest'
import { sealedReview } from '@src/main/adapters/claude-native/sealed-review'
import type { Print } from '@src/main/adapters/claude-native/access'
import { help, probe } from '@tests/unit/main/adapters/claude-native/test-protocol'
import { expectGolden } from '@tests/unit/shared/prompts/golden'
import { cliCallsOver } from '@tests/fakes/cli-calls'

const sessionId = 'e27bedb3-e7c3-49ad-b11b-a1a8435f1072'
const line = (data: unknown) => JSON.stringify(data) + '\n'
const auth = {
  loggedIn: true,
  email: 'a@example.org',
  orgId: 'o',
  authMethod: 'claude.ai',
  apiProvider: 'firstParty',
  subscriptionType: 'pro'
}

it('Auftrag mit Material auf stdin', async () => {
  const stdin: string[] = []
  const print: Print = async (args, options, stdout) => {
    if (probe(args, stdout, '2.1.346', help + ' --no-session-persistence')) return { exitCode: 0, stderr: '' }
    if (args.includes('auth')) {
      stdout(JSON.stringify(auth))
      return { exitCode: 0, stderr: '' }
    }
    await options.beforeInput?.(1, Promise.resolve())
    stdin.push(options.stdin ?? '')
    stdout(
      line({ type: 'system', subtype: 'init', session_id: sessionId, tools: [], mcp_servers: [] }) +
        line({ type: 'result', session_id: sessionId, is_error: false, subtype: 'success', result: 'Antwort' })
    )
    return { exitCode: 0, stderr: '' }
  }
  const review = sealedReview(cliCallsOver(print), async () => true, new AbortController().signal)
  const prompt = 'Prüfe das Material.\n{"brief":"Anmeldung","revision":"abc123","sources":[]}'
  const result = await review({
    sessionId: sessionId as never,
    model: 'sonnet',
    prompt,
    allowed: () => true,
    signal: new AbortController().signal
  })
  expect(result).toEqual({ value: 'Antwort' })
  expect(stdin).toHaveLength(1)
  const value: unknown = JSON.parse(stdin[0]!)
  expect(JSON.stringify(value) + '\n').toBe(stdin[0])
  expectGolden('sealed-review/auftrag.en.json', value)
})
