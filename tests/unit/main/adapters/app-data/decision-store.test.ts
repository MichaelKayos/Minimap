// Der Speicher der Entscheidungsläufe des Autopiloten (agent-driven-interactions/22): Valibot beim Lesen, Änderung nur
// bei unverändertem Stand, wiederholbare Anmeldung mit den verbrauchten Freigaben früherer Läufe.
import { describe, expect, it, vi } from 'vitest'
import { createAutopilotDecisionStore } from '@src/main/adapters/app-data/decision-store'
import { APP_FILES } from '@src/main/ports/app-data'
import type { AutopilotDecisionRequest } from '@src/main/ports/autopilot-decisions'
import { absolutePath } from '@src/shared/brands'
import { attachIdFrom } from '@src/shared/claude/claude-cli'
import { folderKey } from '@src/shared/path-containment'
import { failingAppData, memoryAppData } from '@tests/fakes/app-data'
import { sid } from '@tests/fakes/session-id'

const root = absolutePath('/repo')
const key = folderKey(root, 'posix')
const request: AutopilotDecisionRequest = {
  ticket: '.scratch/feature/issues/01.md',
  startedAt: 1000,
  checkout: null,
  cwd: absolutePath('/repo/.worktrees/01'),
  sessionId: sid('00000000-0000-4000-8000-000000000001'),
  actor: 'agent:orchestrator',
  interactionId: 'release-1',
  release: { field: 'optionId', values: ['yes'] }
}

function setup(initial?: unknown) {
  const data = memoryAppData(initial === undefined ? {} : { [APP_FILES.autopilotDecisions]: { [key]: initial } })
  return { data, store: createAutopilotDecisionStore(data.appData, { error: vi.fn() }, 'posix') }
}

describe('Speicher der Entscheidungsläufe', () => {
  it('liest nur gültige Läufe und lässt ungültige weg', async () => {
    const { store } = setup([{ ...request, phase: 'active' }, { ...request, phase: 'unbekannt' }, 'kaputt'])
    expect(await store.list(root)).toEqual([{ ...request, phase: 'active' }])
  })

  it('ändert einen Lauf auch bei anderer Reihenfolge der Schlüssel, aber nicht bei verändertem Stand', async () => {
    const { store } = setup()
    expect(await store.register(root, request)).toBe('registered')
    const [run] = await store.list(root)
    const reordered = Object.fromEntries(Object.entries(run!).reverse()) as typeof run & object
    const stoppedId = attachIdFrom('lauf1')!
    expect(await store.update(root, reordered, { phase: 'holding', stoppedId })).toBe(true)
    expect(await store.update(root, run!, { phase: 'waiting' })).toBe(false)
    const [holding] = await store.list(root)
    expect(holding).toMatchObject({ phase: 'holding', stoppedId })
    // `undefined` entfernt das Feld wie beim nächsten Lesen.
    expect(await store.update(root, holding!, { phase: 'active', stoppedId: undefined })).toBe(true)
    expect(await store.list(root)).toEqual([{ ...request, phase: 'active' }])
  })

  it('meldet denselben Lauf nur einmal an und gibt neuen Läufen die verbrauchten Freigaben mit', async () => {
    const done = { ...request, phase: 'resumed', spent: ['e0'], released: { eventId: 'e1', version: 1 } }
    const { store } = setup([done])
    expect(await store.register(root, request)).toBe('known')
    const next = { ...request, startedAt: 2000 }
    expect(await store.register(root, next)).toBe('registered')
    expect(await store.register(root, { ...request, startedAt: 3000, interactionId: 'release-2' })).toBe('registered')
    const runs = await store.list(root)
    expect(runs.find((run) => run.startedAt === 2000)).toEqual({ ...next, phase: 'active', spent: ['e0', 'e1'] })
    expect(runs.find((run) => run.startedAt === 3000)?.spent).toBeUndefined()
  })

  it('meldet bei nicht schreibbaren App-Daten keinen Lauf an', async () => {
    const store = createAutopilotDecisionStore(
      failingAppData({ write: new Error('voll') }),
      { error: vi.fn() },
      'posix'
    )
    expect(await store.register(root, request)).toBe('unavailable')
  })
})
