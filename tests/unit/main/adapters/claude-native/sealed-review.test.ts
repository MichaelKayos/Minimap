import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { help, probe } from './test-protocol'
import { sealedReview } from '@src/main/adapters/claude-native/sealed-review'
import type { Print } from '@src/main/adapters/claude-native/access'
import { cliCallsOver } from '@tests/fakes/cli-calls'

// Aufräumen nach der werkzeuglosen Review (verified-delivery/09): ein Rest im Ordner verwirft das Ergebnis nicht.

const fs = vi.hoisted(() => ({ fail: false }))
vi.mock('node:fs/promises', async (original) => {
  const actual = await original<typeof import('node:fs/promises')>()
  return {
    ...actual,
    rm: async (...args: Parameters<typeof actual.rm>) => {
      if (fs.fail) throw Object.assign(new Error('EBUSY'), { code: 'EBUSY' })
      return actual.rm(...args)
    }
  }
})

const sessionId = 'e27bedb3-e7c3-49ad-b11b-a1a8435f1072'
const line = (data: unknown) => JSON.stringify(data) + '\n'
const init = { type: 'system', subtype: 'init', session_id: sessionId, tools: [], mcp_servers: [] }
const result = { type: 'result', session_id: sessionId, is_error: false, subtype: 'success', result: 'Antwort' }
const auth = {
  loggedIn: true,
  email: 'a@example.org',
  orgId: 'o',
  authMethod: 'claude.ai',
  apiProvider: 'firstParty',
  subscriptionType: 'pro'
}

function review(turn: Print) {
  const print = vi.fn<Print>(async (args, options, stdout) => {
    if (probe(args, stdout, '2.1.346', help + ' --no-session-persistence')) return { exitCode: 0, stderr: '' }
    if (args.includes('auth')) {
      stdout(JSON.stringify(auth))
      return { exitCode: 0, stderr: '' }
    }
    return turn(args, options, stdout)
  })
  const execute = sealedReview(cliCallsOver(print), async () => true, new AbortController().signal)
  return () =>
    execute({
      sessionId: sessionId as never,
      model: 'sonnet',
      prompt: 'Prüfen',
      allowed: () => true,
      signal: new AbortController().signal
    })
}

const answer: Print = async (_args, options, stdout) => {
  await options.beforeInput?.(1, Promise.resolve())
  await writeFile(join(options.cwd!, 'rest.json'), '{}')
  stdout(line(init) + line(result))
  return { exitCode: 0, stderr: '' }
}

it('liefert das Ergebnis auch, wenn der Prozess eine Datei im Ordner hinterlässt', async () => {
  fs.fail = false
  expect(await review(answer)()).toEqual({ value: 'Antwort' })
})

it('liefert das Ergebnis auch, wenn der Ordner gesperrt bleibt', async () => {
  fs.fail = true
  try {
    expect(await review(answer)()).toEqual({ value: 'Antwort' })
  } finally {
    fs.fail = false
  }
})
