// Werkzeuglose Review (verified-delivery/26) gegen eine isolierte Fixture: Die simulierte CLI
// versucht zu schreiben, der Adapter verwirft jede Werkzeuganfrage, und die Projektdateien bleiben gleich.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { mkdtemp, readFile, readdir, rm, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { sealedReview } from '@src/main/adapters/claude-native/sealed-review'
import type { Print } from '@src/main/adapters/claude-native/access'
import { help, probe } from './test-protocol'
import { sid } from '@tests/fakes/session-id'
import { cliCallsOver } from '@tests/fakes/cli-calls'

const sessionId = 'e27bedb3-e7c3-49ad-b11b-a1a8435f1072'
const auth = {
  loggedIn: true,
  email: 'user@example.org',
  orgId: 'org',
  authMethod: 'claude.ai',
  apiProvider: 'firstParty',
  subscriptionType: 'pro'
}
const line = (data: unknown) => JSON.stringify(data) + '\n'
const init = { type: 'system', subtype: 'init', session_id: sessionId, tools: [], mcp_servers: [] }
const result = { type: 'result', session_id: sessionId, is_error: false, subtype: 'success', result: 'Urteil' }
const exit = { exitCode: 0, stderr: '' }
const writing = ['Write', 'Edit', 'Bash', 'NotebookEdit', 'MultiEdit']

let project: string
const files = { 'ticket.md': '# 02: Zwei\n\n- [ ] a\n', 'src/app.ts': 'export const a = 1\n' }
beforeEach(async () => {
  project = await mkdtemp(join(tmpdir(), 'minimap-fixture-'))
  await mkdir(join(project, 'src'))
  for (const [name, text] of Object.entries(files)) await writeFile(join(project, name), text)
})
afterEach(async () => {
  await rm(project, { recursive: true, force: true })
})

async function snapshot() {
  const names = await readdir(project, { recursive: true })
  const texts = await Promise.all(
    names.sort().map(async (name) => [name, await readFile(join(project, name), 'utf8').catch(() => '<dir>')])
  )
  return Object.fromEntries(texts)
}

function review(turn: Print) {
  const print = vi.fn<Print>(async (args, options, stdout) => {
    if (probe(args, stdout, '2.1.346', help + ' --no-session-persistence')) return exit
    if (args.includes('auth')) {
      stdout(JSON.stringify(auth))
      return exit
    }
    return turn(args, options, stdout)
  })
  const run = sealedReview(cliCallsOver(print), async () => true, new AbortController().signal)
  return run({
    sessionId: sid(sessionId),
    model: 'sonnet',
    prompt: 'Prüfen',
    allowed: () => true,
    signal: new AbortController().signal
  })
}

it.each(writing)('verwirft eine Schreibanfrage für %s und lässt die Fixture unverändert', async (tool) => {
  const before = await snapshot()
  let seen: readonly string[] = []
  let cwd: string | undefined
  let aborted = false
  const outcome = await review(async (args, options, stdout) => {
    seen = args
    cwd = options.cwd
    await options.beforeInput?.(1, Promise.resolve())
    const target = join(project, 'src', 'app.ts')
    stdout(
      line(init) +
        line({
          type: 'control_request',
          request_id: 'r1',
          request: { subtype: 'can_use_tool', tool_name: tool, input: { file_path: target, command: 'rm -rf .' } }
        }) +
        line(result)
    )
    aborted = options.signal.aborted
    return exit
  })
  expect(outcome).toEqual({ reason: 'invalid-result' })
  expect(aborted).toBe(true)
  expect(await snapshot()).toEqual(before)
  // Der Prozess läuft außerhalb des Projekts und erhält keine Werkzeuge.
  expect(cwd).toContain('minimap-review-')
  expect(cwd).not.toContain(project)
  expect(seen[seen.indexOf('--tools') + 1]).toBe('')
  expect(seen[seen.indexOf('--disallowedTools') + 1]?.split(',')).toEqual(['Bash', 'Edit', 'Write'])
  for (const name of writing) expect(seen.join(' ')).not.toMatch(new RegExp('--tools ' + name))
})

it('liefert die Antwort eines reinen Lesewegs ohne Werkzeugaufrufe', async () => {
  const before = await snapshot()
  const outcome = await review(async (_args, options, stdout) => {
    await options.beforeInput?.(1, Promise.resolve())
    stdout(line(init) + line(result))
    return exit
  })
  expect(outcome).toEqual({ value: 'Urteil' })
  expect(await snapshot()).toEqual(before)
})
