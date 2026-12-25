// Der Speicher der Rückfragen des Autopiloten (agent-inbox/13): Valibot beim Lesen, Anmeldung einmal je Frage,
// Änderung nur bei unverändertem Stand.
import { describe, expect, it, vi } from 'vitest'
import { createAutopilotQuestionStore } from '@src/main/adapters/app-data/question-store'
import { APP_FILES } from '@src/main/ports/app-data'
import type { AutopilotQuestionRequest } from '@src/main/ports/autopilot-questions'
import { absolutePath } from '@src/shared/brands'
import { attachIdFrom } from '@src/shared/claude/claude-cli'
import { folderKey } from '@src/shared/path-containment'
import { failingAppData, memoryAppData } from '@tests/fakes/app-data'
import { sid } from '@tests/fakes/session-id'

const root = absolutePath('/repo')
const key = folderKey(root, 'posix')
const request: AutopilotQuestionRequest = {
  ticket: '.scratch/feature/issues/01.md',
  startedAt: 1000,
  checkout: null,
  cwd: absolutePath('/repo/.worktrees/01'),
  sessionId: sid('00000000-0000-4000-8000-000000000001'),
  actor: 'agent:minimap-autopilot',
  threadId: 'chat-1',
  questionId: 'frage-1',
  line: 1
}

function setup(initial?: unknown) {
  const data = memoryAppData(initial === undefined ? {} : { [APP_FILES.autopilotQuestions]: { [key]: initial } })
  return { data, store: createAutopilotQuestionStore(data.appData, { error: vi.fn() }, 'posix') }
}

describe('Speicher der Rückfragen', () => {
  it('liest nur gültige Läufe und lässt ungültige weg', async () => {
    const { store } = setup([{ ...request, phase: 'active' }, { ...request, phase: 'unbekannt' }, 'kaputt'])
    expect(await store.list(root)).toEqual([{ ...request, phase: 'active' }])
  })

  it('meldet dieselbe Zeile desselben Laufs nur einmal an, auch nach einem Neustart', async () => {
    const { data, store } = setup()
    expect(await store.register(root, request)).toBe('registered')
    const [run] = await store.list(root)
    expect(await store.update(root, run!, { phase: 'waiting', stoppedId: attachIdFrom('lauf1') })).toBe(true)
    const again = createAutopilotQuestionStore(data.appData, { error: vi.fn() }, 'posix')
    expect(await again.register(root, request)).toBe('known')
    expect(await again.find(root, 'frage-1')).toMatchObject({ phase: 'waiting', stoppedId: 'lauf1' })
    expect(await again.register(root, { ...request, questionId: 'frage-2', line: 2 })).toBe('registered')
    expect(await again.list(root)).toHaveLength(2)
  })

  it('ändert einen Lauf nur bei unverändertem Stand und nimmt eine Antwort wieder weg', async () => {
    const { store } = setup()
    await store.register(root, request)
    const [run] = await store.list(root)
    expect(await store.update(root, run!, { answer: { id: 'a', body: 'Ja' } })).toBe(true)
    expect(await store.update(root, run!, { phase: 'dismissed' })).toBe(false)
    const [answered] = await store.list(root)
    expect(await store.update(root, answered!, { answer: undefined })).toBe(true)
    expect(await store.list(root)).toEqual([{ ...request, phase: 'active' }])
  })

  it('behält offene Läufe und höchstens fünfzig beendete', async () => {
    const run = (line: number, phase: string) => ({ ...request, questionId: `frage-${line}`, line, phase })
    const finished = Array.from({ length: 50 }, (_, index) => run(index + 2, 'dismissed'))
    const { store } = setup([run(1, 'waiting'), ...finished, run(60, 'active')])
    const last = await store.find(root, 'frage-60')
    expect(await store.update(root, last!, { phase: 'resumed' })).toBe(true)
    const kept = await store.list(root)
    expect(kept).toHaveLength(51)
    expect(kept.map(({ line }) => line).slice(0, 2)).toEqual([1, 3])
  })

  it('meldet bei nicht schreibbaren App-Daten keinen Lauf an', async () => {
    const data = failingAppData({ write: 'io' })
    const store = createAutopilotQuestionStore(data, { error: vi.fn() }, 'posix')
    expect(await store.register(root, request)).toBe('unavailable')
  })
})
