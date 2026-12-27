import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import * as v from 'valibot'
import { sessionIdSchema } from '../../src/shared/brands'
import { parsedJson } from '../../src/shared/workflow/repo-config'

const agent = v.object({
  sessionId: sessionIdSchema,
  id: v.optional(v.string()),
  kind: v.string(),
  status: v.optional(v.string()),
  state: v.optional(v.string()),
  cwd: v.optional(v.string()),
  pid: v.optional(v.number()),
  startedAt: v.optional(v.number())
})
const actors = v.array(agent)
export const AUTOPILOT_FIXTURE_ID = '13a70caf'

/** Angehalten wie beim echten Claude: Eine fertige Session bleibt `done`, jede andere wird `stopped` (agent-inbox/62). */
const isStopped = ({ state, status, pid }: Pick<FakeAgent, 'state' | 'status' | 'pid'>): boolean =>
  state === 'stopped' || (state === 'done' && status === undefined && pid === undefined)

export function visibleFakeAgents(raw: string, all: boolean): string {
  const values = v.safeParse(actors, parsedJson(raw))
  if (!values.success || all) return raw
  // Die Ersatzliste ohne --all zeigt nur die laufenden Hintergrundprozesse.
  const hidden = values.output.map((entry) => entry.id === AUTOPILOT_FIXTURE_ID && isStopped(entry))
  if (!hidden.includes(true)) return raw
  const originals: unknown[] = JSON.parse(raw)
  return JSON.stringify(originals.filter((_item, index) => !hidden[index]))
}

type FakeAgent = v.InferOutput<typeof agent>
type FixtureAgent = { originals: unknown[]; index: number; found: FakeAgent }
const failed = (): { exitCode: number; stderr: string } => ({ exitCode: 1, stderr: '' })

/** Hält `claude stop <id>` den Autopiloten der Vorlage an? */
const stopsFixture = (args: readonly string[]): boolean => args[0] === 'stop' && args[1] === AUTOPILOT_FIXTURE_ID

/** Der Autopilot der Vorlage in agents.json, dazu die Liste, wie sie auf der Platte steht. */
async function fixtureAgent(file: string): Promise<FixtureAgent | undefined> {
  const raw = await readFile(file, 'utf8')
  const all = v.safeParse(actors, parsedJson(raw))
  if (!all.success) return undefined
  const index = all.output.findIndex(({ id }) => id === AUTOPILOT_FIXTURE_ID)
  const found = all.output[index]
  if (!found) return undefined
  const originals: unknown[] = JSON.parse(raw)
  return { originals, index, found }
}

/** Setzt genau den angehaltenen Autopiloten fort: `--bg --resume <Session> -- <Auftrag>`. */
function resumesStopped(args: readonly string[], found: FakeAgent): boolean {
  const expected = ['--bg', '--resume', found.sessionId, '--']
  return args.length === 5 && isStopped(found) && expected.every((part, index) => args[index] === part)
}

/** Fortsetzen im Hintergrund: merkt die Argumente und meldet die kurze ID wie `claude --bg`. */
async function resumeFixture(
  directory: string,
  args: readonly string[],
  { originals, index, found }: FixtureAgent,
  stdout: (text: string) => void
): Promise<boolean> {
  if (!resumesStopped(args, found)) return false
  originals[index] = { ...found, status: 'busy', state: 'working' }
  await writeFile(join(directory, 'inbox-autopilot-argv.json'), JSON.stringify(args))
  stdout('backgrounded · ' + AUTOPILOT_FIXTURE_ID)
  return true
}

export async function fakeAutopilotPrint(
  directory: string,
  args: readonly string[],
  stdout: (text: string) => void
): Promise<{ exitCode: number; stderr: string } | undefined> {
  const stopping = stopsFixture(args)
  if (!stopping && !args.includes('--bg')) return undefined
  const file = join(directory, 'agents.json')
  const fixture = await fixtureAgent(file)
  if (!fixture) return failed()
  if (stopping) {
    fixture.originals[fixture.index] = {
      ...fixture.found,
      pid: undefined,
      status: undefined,
      state: fixture.found.state === 'done' ? 'done' : 'stopped'
    }
  } else if (!(await resumeFixture(directory, args, fixture, stdout))) {
    return failed()
  }
  await writeFile(file, JSON.stringify(fixture.originals))
  return { exitCode: 0, stderr: '' }
}
