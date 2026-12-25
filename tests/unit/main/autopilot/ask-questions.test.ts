// Wie lange der Wächter eine Rückfrage wiederholt, die gerade nicht ging (agent-inbox/13).
import { expect, it, vi } from 'vitest'
import { questionAsks } from '@src/main/autopilot/ask-questions'
import type { AskAutopilotQuestion } from '@src/main/ports/autopilot-questions'
import type { AutopilotRun } from '@src/shared/autopilot/runs'
import { sid } from '@tests/fakes/session-id'
import { session, ticket } from '../../builders'
import { ENV, path } from './watcher-world'
import { defaultConfig } from '@src/shared/workflow/config'

const words = { inbox: 'E', clarify: 'K', ready: 'B', build: 'U', verify: 'N', closed: 'G' }
const run: AutopilotRun = {
  ticket: path('01'),
  title: 'T01',
  sessionId: sid('s-01'),
  worktree: '/wt/f-01',
  start: 100,
  result: 'running'
}

function setup() {
  const askQuestion = vi.fn<AskAutopilotQuestion>(async () => 'later')
  const ask = questionAsks({ runs: { runs: () => [run] }, askQuestion })
  const look = (seenSince: number) =>
    ask(ENV, {
      workflow: defaultConfig(words, 'P', 'F', 'B'),
      tickets: [ticket({ path: path('01'), stage: 'build', comments: '**Frage:** Eins?\n\n**Frage:** Zwei?' })],
      sessions: [session({ id: 's-01', status: 'free' })],
      seenSince,
      asked: []
    })
  return { askQuestion, look }
}

it('wiederholt sie etwa zehn Minuten, dann gilt sie als nicht möglich; häufige Lesungen kürzen das nicht', async () => {
  const { look } = setup()
  for (let read = 0; read < 100; read++)
    expect(await look(1_000)).toEqual({ any: false, asking: [{ sessionId: 's-01', until: 16_000 }] })
  let now = 1_000
  for (let read = 1; read < 40; read++) {
    now += 15_000
    expect((await look(now)).asking).toEqual([{ sessionId: 's-01', until: now + 15_000 }])
  }
  // Auch eine zweite Lesung danach beginnt keine neue Frist.
  for (let read = 0; read < 2; read++) {
    now += 15_000
    expect(await look(now)).toEqual({ any: false, asking: [] })
  }
})

it('stellt die weitere Zeile nicht vor der ersten', async () => {
  const { askQuestion, look } = setup()
  await look(1_000)
  expect(askQuestion.mock.calls.map(([, { line }]) => line)).toEqual([1])
  askQuestion.mockResolvedValue('asked')
  expect(await look(2_000)).toEqual({ any: true, asking: [] })
  expect(askQuestion.mock.calls.map(([, { line }]) => line)).toEqual([1, 1, 2])
})
