/**
 * Der Import-Planer im Worker (workflow-board/60): dieselbe Logik wie im Thread
 * (`plannerHandler`), hier mit einem Ersatz-Thread im selben Prozess, der wie
 * ein Worker kopiert (`structuredClone`) und später antwortet. Dazu: Ein
 * abgestürzter Worker lässt nichts hängen, der letzte `release` beendet ihn.
 */
import { describe, expect, it, vi } from 'vitest'
import { createImportPlanner, type PlannerThread } from '@src/main/adapters/import-planner'
import { plannerHandler } from '@src/main/adapters/import-planner/worker'
import type { PlannerReply, PlannerRequest } from '@src/main/adapters/import-planner/protocol'
import { memoryImportPlanner } from '@tests/fakes/import-planner'
import { importPlannerConformance } from '@tests/import-planner/conformance'
import { planImport } from '@src/shared/workflow/import/plan'
import { defaultImportMapping } from '@src/shared/workflow/import/survey-model'

vi.mock('@src/main/adapters/import-planner/worker?modulePath', () => ({ default: '' }))

/** Ein Thread im selben Prozess; `crash()` meldet `exit` wie ein abgestürzter Worker. */
function inProcessThread() {
  const handle = plannerHandler()
  const listeners: { message: ((reply: PlannerReply) => void)[]; exit: (() => void)[] } = { message: [], exit: [] }
  let terminated = false
  let hold = false
  const thread: PlannerThread & { crash(): void; hold(): void; readonly terminated: boolean } = {
    postMessage(request: PlannerRequest) {
      const copy = structuredClone(request)
      setImmediate(() => {
        if (hold || terminated) return
        for (const reply of handle(copy)) for (const listener of listeners.message) listener(structuredClone(reply))
      })
    },
    on(event: 'message' | 'error' | 'exit', listener: never) {
      if (event === 'message') listeners.message.push(listener)
      if (event === 'exit') listeners.exit.push(listener)
    },
    terminate() {
      terminated = true
    },
    crash() {
      for (const listener of listeners.exit) listener()
    },
    hold: () => void (hold = true),
    get terminated() {
      return terminated
    }
  }
  return thread
}

importPlannerConformance('Worker', () => createImportPlanner(inProcessThread))
importPlannerConformance('Speicher', memoryImportPlanner)

const files = [{ path: 'a.md', text: '---\ntype: PBI\n---\nA' }]
const existing = { featureFolders: [], epics: [], importedFrom: [] }
const labels = { withoutFeature: 'Ohne Feature' }

describe('createImportPlanner', () => {
  it('stürzt der Worker ab, antworten offene Anfragen und seine Quellen mit failed; die nächste Quelle startet neu', async () => {
    const threads: ReturnType<typeof inProcessThread>[] = []
    const planner = createImportPlanner(() => {
      const thread = inProcessThread()
      threads.push(thread)
      return thread
    })
    const source = await planner.open(files)
    if ('reason' in source) throw new Error(source.reason)
    threads[0]!.hold()
    const asked = source.survey()
    threads[0]!.crash()
    expect(await asked).toEqual({ reason: 'failed' })
    expect(await source.survey()).toEqual({ reason: 'failed' })
    const again = await planner.open(files)
    expect('reason' in again).toBe(false)
    expect(threads).toHaveLength(2)
  })

  it('der letzte release beendet den Worker', async () => {
    const threads: ReturnType<typeof inProcessThread>[] = []
    const planner = createImportPlanner(() => {
      const thread = inProcessThread()
      threads.push(thread)
      return thread
    })
    const first = await planner.open(files)
    const second = await planner.open(files)
    if ('reason' in first || 'reason' in second) throw new Error('nicht geöffnet')
    first.release()
    expect(threads[0]!.terminated).toBe(false)
    second.release()
    expect(threads[0]!.terminated).toBe(true)
  })

  it('ein großer Plan kommt in Teilen zurück und wird wieder ganz', async () => {
    const many = Array.from({ length: 30 }, (_, index) => ({
      path: `t${index}.md`,
      text: `---\ntype: PBI\n---\n${'x'.repeat(100_000)}`
    }))
    const posted: string[] = []
    const planner = createImportPlanner(() => {
      const thread = inProcessThread()
      const post = thread.postMessage.bind(thread)
      thread.postMessage = (request) => {
        posted.push(request.op)
        post(request)
      }
      return thread
    })
    const source = await planner.open(many)
    if ('reason' in source) throw new Error(source.reason)
    expect(posted.filter((op) => op === 'add').length).toBeGreaterThan(1)
    const survey = await source.survey()
    if ('reason' in survey) throw new Error(survey.reason)
    const args = { mapping: defaultImportMapping(survey), existing, labels }
    expect(await source.plan(args)).toEqual(planImport({ files: many, ...args }))
  })

  it('lässt sich der Worker nicht starten, ist das ein Grund, keine Ausnahme', async () => {
    const planner = createImportPlanner(() => {
      throw new Error('kein Worker')
    })
    expect(await planner.open(files)).toEqual({ reason: 'failed' })
  })
})
