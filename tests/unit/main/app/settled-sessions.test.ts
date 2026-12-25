/**
 * Wann die Session eines früheren Laufs den Ordner für den nächsten freigibt (workflows/74), vom Laufjournal über die
 * Belegung bis zur Reservierung. Ersetzt sind Git und die Liste der Sessions.
 */
import { expect, it, vi } from 'vitest'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { nativeOccupancy } from '@src/main/app/native-lifecycle'
import { createNativeFolders } from '@src/main/git'
import { manualReservation } from '@src/main/ipc/routes/manual-reservation'
import { createWorkflowRuns } from '@src/main/workflows'
import { absolutePath } from '@src/shared/brands'
import type { Session } from '@src/shared/session'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { memoryAppData } from '@tests/fakes/app-data'
import { sid } from '@tests/fakes/session-id'
import { session } from '../../builders'

const root = absolutePath('/repo')
const tree = absolutePath('/repo-pr')
const old = sid('alt')
const shape = { x: 0, y: 0, width: 40, height: 30 }
const prompt = { prompt: 'Los', completion: 'confirmation', rights: 'workspace', session: 'new' }
const definition: WorkflowDefinition = {
  id: 'umsetzen',
  name: 'Umsetzen',
  version: '1',
  nodes: [
    { ...shape, id: 's', kind: 'start' },
    { ...shape, id: 'job', kind: 'prompt', settings: prompt },
    { ...shape, id: 'after', kind: 'human', settings: { completion: 'confirmation' } },
    { ...shape, id: 'e', kind: 'end' }
  ],
  lanes: [],
  flows: [
    { id: 'one', sourceId: 's', targetId: 'job' },
    { id: 'two', sourceId: 'job', targetId: 'after' },
    { id: 'three', sourceId: 'after', targetId: 'e' }
  ]
}

function setUp() {
  const data = jsonWorkflows(memoryAppData().appData)
  let now = 1000
  const runs = createWorkflowRuns(data, root, { now: () => now })
  const started = runs.start(definition, 'lauf')
  if ('reason' in started) throw new Error(started.reason)
  const address = { runId: 'lauf', revision: 0, invocationId: started.commands[0]!.invocationId }
  const questionId = JSON.stringify({ ...address, nodeId: 'job', sessionId: old })
  runs.apply({ kind: 'ask', ...address, questionId }, 1)
  const rows: Session[] = [
    session({ id: old, cwd: tree, worktree: tree, location: 'background', status: 'free', lastActivity: 1500 })
  ]
  const folders = createNativeFolders({
    platform: 'posix',
    linked: async () => [tree],
    reserve: () => ({ dispose: vi.fn() }),
    realPath: async (path) => path,
    directoryId: async (path) => path,
    occupied: nativeOccupancy(
      'posix',
      () => ({ environmentSessions: async () => rows }),
      { isStartingIn: () => false, isResuming: () => false, isStopping: () => false },
      data
    )
  })
  const claim = () => folders.claimWriter(root, tree, { kind: 'workflow', label: 'review' })
  const release = async () => {
    const claimed = await claim()
    if ('value' in claimed) claimed.value.dispose()
    return 'value' in claimed ? 'frei' : claimed.reason
  }
  return {
    rows,
    folders,
    claim,
    release,
    /** Der Schritt der alten Session ist fertig, der Lauf geht weiter. */
    finish() {
      now = 2000
      const answer = JSON.stringify({ questionId, choice: 'accept', evidence: 'gut', values: {} })
      const answered = runs.apply({ kind: 'answer', ...address, questionId, answer }, 2)
      if ('reason' in answered) throw new Error(answered.reason)
      runs.apply({ kind: 'complete', ...address, invocationId: answered.commands[0]!.invocationId }, 3)
    },
    cancel() {
      now = 2000
      runs.apply({ kind: 'cancel', runId: 'lauf', revision: 0 }, 2)
    }
  }
}

it.each(['finish', 'cancel'] as const)(
  'gibt den Ordner einer ruhenden Session frei, sobald %s sie abschließt',
  async (end) => {
    const world = setUp()
    expect(await world.release()).toBe('busy')
    world[end]()
    expect(await world.release()).toBe('frei')
  }
)

it('gibt den Ordner auch frei, wenn Claude Code die ruhende Session danach von selbst zusammenfasst', async () => {
  const world = setUp()
  world.finish()
  Object.assign(world.rows[0]!, { lastActivity: 9000, lastMessageAt: 1500 })
  expect(await world.release()).toBe('frei')
})

it.each<[string, Partial<Session>]>([
  ['die arbeitet', { status: 'running' }],
  ['die auf dich wartet', { status: 'needs-you' }],
  ['deren Stand unbekannt ist', { status: undefined }],
  ['deren Ort unbekannt ist', { location: undefined }],
  ['in die danach jemand schrieb', { lastActivity: 2001 }],
  ['in der danach jemand sprach', { lastActivity: 2001, lastMessageAt: 2001 }],
  ['die kein Lauf gestartet hat', { id: sid('fremd') }],
  ['die ein Mensch unter neuer ID weiterführt', { id: sid('neu'), replaces: [old] }]
])('hält den Ordner mit einer Session, %s', async (_, changes) => {
  const world = setUp()
  world.finish()
  Object.assign(world.rows[0]!, changes)
  expect(await world.release()).toBe('busy')
})

it('hält den Ordner für alle anderen: Automatik, Git und die Auskunft über Ordner', async () => {
  const { finish, folders } = setUp()
  finish()
  expect(await folders.claimWriter(root, tree, { kind: 'automatic' })).toEqual({ reason: 'busy' })
  expect(await folders.claimWriter(root, tree, { kind: 'git' })).toEqual({ reason: 'busy' })
  expect(await folders.list(root)).toMatchObject({ value: [{ busy: false }, { busy: true }] })
})

it('lässt einen Menschen die alte Session nicht fortsetzen, solange der neue Lauf den Ordner hält', async () => {
  const { finish, claim, folders, rows, release } = setUp()
  finish()
  const writer = await claim()
  expect(writer).toHaveProperty('value')
  const resume = manualReservation({ nativeSessions: folders }, root, () => true, 'alt', old)
  expect(await resume(tree)).toBeUndefined()
  if ('value' in writer) writer.value.dispose()
  // Schreibt der Mensch in die noch angehängte alte Session, hält sie den nächsten Schritt des Laufs auf.
  rows[0]!.status = 'running'
  expect(await release()).toBe('busy')
})
