/**
 * Die Ersatz-CLI der E2E-Tests hält Sessions an wie das echte Claude (agent-inbox/62): Eine fertige bleibt `done`, jede
 * andere wird `stopped`, beide ohne Prozess und Status und nur noch mit `--all` in der Liste.
 */
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { AUTOPILOT_FIXTURE_ID, fakeAutopilotPrint, visibleFakeAgents } from '@tests/fakes/autopilot-questions'

const exec = promisify(execFile)
const cli = resolve('tests/fake-claude/claude.cjs')
const agent = {
  sessionId: '00000000-0000-4000-8000-000000000062',
  id: AUTOPILOT_FIXTURE_ID,
  kind: 'background',
  cwd: '/projekt',
  startedAt: 1,
  pid: 7,
  status: 'idle'
}
let directory: string
beforeEach(async () => void (directory = await mkdtemp(join(tmpdir(), 'minimap-stop-'))))
afterEach(() => rm(directory, { recursive: true, force: true }))

it.each([
  { ends: 'done', stopped: 'done' },
  { ends: 'blocked', stopped: 'stopped' }
])('claude stop nach $ends: $stopped ohne Prozess, in beiden Ersätzen', async ({ ends, stopped }) => {
  const source = JSON.stringify([{ ...agent, state: ends }])
  const file = join(directory, 'agents.json')
  await writeFile(join(directory, 'fake-agents.json'), source)
  await writeFile(file, source)
  const run = async (...args: string[]) =>
    (await exec(process.execPath, [cli, ...args], { env: { ...process.env, CLAUDE_CONFIG_DIR: directory } })).stdout
  expect(JSON.parse(await run('agents', '--json'))).toHaveLength(1)
  expect(JSON.parse(visibleFakeAgents(source, false))).toHaveLength(1)

  await run('stop', AUTOPILOT_FIXTURE_ID)
  await fakeAutopilotPrint(directory, ['stop', AUTOPILOT_FIXTURE_ID], () => undefined)

  const { pid: _pid, status: _status, ...rest } = agent
  const text = await readFile(file, 'utf8')
  expect(JSON.parse(await run('agents', '--json', '--all'))).toEqual([{ ...rest, state: stopped }])
  expect(JSON.parse(visibleFakeAgents(text, true))).toEqual([{ ...rest, state: stopped }])
  expect(JSON.parse(await run('agents', '--json'))).toEqual([])
  expect(JSON.parse(visibleFakeAgents(text, false))).toEqual([])
  expect(JSON.parse(await readFile(join(directory, 'jobs', AUTOPILOT_FIXTURE_ID, 'state.json'), 'utf8')).state).toBe(
    stopped
  )
})
