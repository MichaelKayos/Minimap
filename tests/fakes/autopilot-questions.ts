import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import * as v from 'valibot'
import { sessionIdSchema } from '../../src/shared/brands'
import { attachIdFrom } from '../../src/shared/claude/claude-cli'
import type { AutopilotQuestionRuns } from '../../src/main/ports/autopilot-questions'
import { parsedJson } from '../../src/shared/workflow/repo-config'

const rootSchema = v.pipe(v.string(), v.brand('AbsolutePath'))
const entry = v.object({
  root: rootSchema,
  run: v.object({
    ticket: v.string(),
    startedAt: v.number(),
    checkout: v.nullable(v.string()),
    cwd: rootSchema,
    sessionId: sessionIdSchema,
    actor: v.string(),
    threadId: v.string(),
    questionId: v.string(),
    phase: v.picklist(['active', 'holding', 'waiting', 'resuming', 'resumed', 'uncertain']),
    stoppedId: v.optional(
      v.pipe(
        v.string(),
        v.transform((value: string) => attachIdFrom(value))
      )
    ),
    answer: v.optional(v.object({ id: v.string(), body: v.string() }))
  })
})

const agent = v.object({
  sessionId: sessionIdSchema,
  id: v.optional(v.string()),
  kind: v.string(),
  status: v.optional(v.string()),
  state: v.optional(v.string()),
  cwd: v.optional(v.string()),
  startedAt: v.optional(v.number())
})
const actors = v.array(agent)
export const AUTOPILOT_FIXTURE_ID = '13a70caf'

export function fakeAutopilotQuestionRuns(directory: string): AutopilotQuestionRuns {
  const file = join(directory, 'inbox-autopilot-run.json')
  let pending = Promise.resolve(true)
  async function fromDisk() {
    const saved = await readFile(file, 'utf8').catch(() => undefined)
    const result = v.safeParse(entry, parsedJson(saved))
    return result.success ? result.output : undefined
  }
  return {
    async find(root, questionId) {
      const current = await fromDisk()
      return current?.root === root && current.run.questionId === questionId ? current.run : undefined
    },
    update(root, expected, change) {
      const next = pending.then(async () => {
        const current = await fromDisk()
        if (!current || current.root !== root || JSON.stringify(current.run) !== JSON.stringify(expected)) return false
        await writeFile(file, JSON.stringify({ root, run: { ...current.run, ...change } }))
        return true
      })
      pending = next.catch(() => false)
      return pending
    }
  }
}

export function visibleFakeAgents(raw: string, all: boolean): string {
  const values = v.safeParse(actors, parsedJson(raw))
  if (!values.success || all) return raw
  // Die Ersatzliste ohne --all zeigt nur die laufenden Hintergrundprozesse.
  if (!values.output.some(({ id, state }) => id === AUTOPILOT_FIXTURE_ID && state === 'stopped')) return raw
  const originals: unknown[] = JSON.parse(raw)
  return JSON.stringify(
    originals.filter(
      (_item, index) => values.output[index]?.id !== AUTOPILOT_FIXTURE_ID || values.output[index]?.state !== 'stopped'
    )
  )
}

export async function fakeAutopilotPrint(
  directory: string,
  args: readonly string[],
  stdout: (text: string) => void
): Promise<{ exitCode: number; stderr: string } | undefined> {
  const stopping = args[0] === 'stop' && args[1] === AUTOPILOT_FIXTURE_ID
  if (!stopping && !args.includes('--bg')) return undefined
  const file = join(directory, 'agents.json')
  const raw = await readFile(file, 'utf8')
  const all = v.safeParse(actors, parsedJson(raw))
  if (!all.success) return { exitCode: 1, stderr: '' }
  const index = all.output.findIndex(({ id }) => id === AUTOPILOT_FIXTURE_ID)
  const found = all.output[index]
  if (!found) return { exitCode: 1, stderr: '' }
  const originals: unknown[] = JSON.parse(raw)
  if (stopping) {
    originals[index] = { ...found, status: undefined, state: 'stopped' }
  } else {
    const [background, resume, sessionId, separator] = args
    const match =
      args.length === 5 &&
      background === '--bg' &&
      resume === '--resume' &&
      sessionId === found.sessionId &&
      separator === '--' &&
      found.state === 'stopped'
    if (!match) return { exitCode: 1, stderr: '' }
    originals[index] = { ...found, status: 'busy', state: 'working' }
    await writeFile(join(directory, 'inbox-autopilot-argv.json'), JSON.stringify(args))
    stdout('backgrounded · ' + AUTOPILOT_FIXTURE_ID)
  }
  await writeFile(file, JSON.stringify(originals))
  return { exitCode: 0, stderr: '' }
}
