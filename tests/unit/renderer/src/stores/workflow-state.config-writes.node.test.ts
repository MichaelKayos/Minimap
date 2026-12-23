import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { defaultConfig } from '@src/shared/workflow/config'
import type { SaveConfigResult } from '@src/shared/contract/workflow'
import type { WorkflowConfig, WorkflowConfigState } from '@src/shared/workflow/model'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { fakeApi } from '../../../api-module'
import { snapshot } from '../../../builders'
import { gameEpics, gameFeatures } from '../../../game-repo.testutil'

const titles = {
  inbox: 'Eingang',
  clarify: 'Klären',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachprüfen',
  closed: 'Geschlossen'
}
const base: WorkflowConfig = { ...defaultConfig(titles, 'a', 'b', 'c'), epics: gameEpics, looseFeatures: [] }
const epicIds = gameEpics.map(({ id }) => id)

let workflow: ReturnType<typeof useWorkflowStateStore>
/** Die offenen Antworten auf saveConfig, in der Folge der Aufrufe. */
let answers: ((result: SaveConfigResult) => void)[]

const calls = () => fakeApi().workflow.saveConfig.mock.calls.map(([input]) => input)

/** Antwortet auf den nächsten offenen Aufruf, als hätte der Hauptprozess geschrieben. */
async function answer(source: 'repo' | 'local', hash?: string, kind: 'saved' | 'changed' = 'saved'): Promise<void> {
  const pending = calls()[calls().length - answers.length]!
  const config = kind === 'saved' ? (pending.config as WorkflowConfig) : base
  const state = { config, source, ...(hash ? { hash } : {}) } as WorkflowConfigState
  answers.shift()!({ kind, state } as SaveConfigResult)
  await new Promise((resolve) => setTimeout(resolve))
}

function setup(source: 'repo' | 'local', hash?: string): void {
  workflow.useConfigState({ config: base, source, ...(hash ? { hash } : {}) } as WorkflowConfigState)
}

beforeEach(() => {
  setActivePinia(createPinia())
  workflow = useWorkflowStateStore()
  workflow.snapshot = snapshot({ features: gameFeatures })
  answers = []
  fakeApi().workflow.saveConfig.mockImplementation(
    () => new Promise<SaveConfigResult>((resolve) => answers.push(resolve))
  )
})

describe('Konfiguration nacheinander schreiben (workflow-board/61)', () => {
  it('lokal (ohne Stand der Datei): Bewegung, Umbenennen und neues Epic gehen alle drei hinein', async () => {
    setup('local')
    const move = workflow.priorityWork.move({ kind: 'features', epic: '' }, ['notizen', 'ideen'])
    const rename = workflow.epicWork.changeEpic('welt', 'Welt 2', '')
    const add = workflow.epicWork.addEpic('Neu', '')
    await new Promise((resolve) => setTimeout(resolve))
    // Erst die Bewegung ist unterwegs; die anderen warten auf sie.
    expect(calls()).toHaveLength(1)
    await answer('local')
    expect(calls()).toHaveLength(2)
    expect(calls()[1]!.config.looseFeatures).toEqual(['notizen', 'ideen'])
    await answer('local')
    await answer('local')
    expect(await Promise.all([move, rename, add])).toEqual([
      { ok: true },
      { ok: true, id: 'welt' },
      { ok: true, id: 'neu' }
    ])
    const last = calls()[2]!.config
    expect(last.looseFeatures).toEqual(['notizen', 'ideen'])
    expect(last.epics.find(({ id }) => id === 'welt')?.title).toBe('Welt 2')
    expect(last.epics.map(({ id }) => id)).toEqual([...epicIds, 'neu'])
    expect(workflow.config).toEqual(last)
  })

  it('mit Repository-Datei: der zweite Schreibvorgang schickt den Stand nach dem ersten, kein „geändert“', async () => {
    setup('repo', 'h1')
    const move = workflow.priorityWork.move({ kind: 'epics' }, ['welt', 'farm'])
    const rename = workflow.epicWork.changeEpic('farm', 'Hof', '')
    await new Promise((resolve) => setTimeout(resolve))
    await answer('repo', 'h2')
    await answer('repo', 'h3')
    expect(await Promise.all([move, rename])).toEqual([{ ok: true }, { ok: true, id: 'farm' }])
    expect(calls().map(({ hash }) => hash)).toEqual(['h1', 'h2'])
    expect(
      calls()[1]!
        .config.epics.slice(0, 2)
        .map(({ id, title }) => [id, title])
    ).toEqual([
      ['welt', 'Welt'],
      ['farm', 'Hof']
    ])
  })

  it('ein späterer älterer Stand von außen ändert den Schreibvorgang nicht, der schon unterwegs ist', async () => {
    setup('repo', 'h1')
    void workflow.priorityWork.move({ kind: 'features', epic: '' }, ['notizen', 'ideen'])
    void workflow.epicWork.changeEpic('welt', 'Welt 2', '')
    const third = workflow.epicWork.changeEpic('farm', 'Hof', '')
    await new Promise((resolve) => setTimeout(resolve))
    await answer('repo', 'h2')
    const afterFirst = calls()[0]!.config as WorkflowConfig
    await answer('repo', 'h3')
    // Der dritte baute gleich nach der Antwort auf den zweiten, bevor ein Ereignis dazwischenkommt.
    expect(calls()[2]!.hash).toBe('h3')
    expect(calls()[2]!.config.epics.find(({ id }) => id === 'welt')?.title).toBe('Welt 2')
    // Der Wächter der Datei meldet spät den Stand nach dem ersten; die Antwort auf den dritten gilt danach.
    workflow.useConfigState({ config: afterFirst, source: 'repo', hash: 'h2' } as WorkflowConfigState)
    await answer('repo', 'h4')
    expect(await third).toEqual({ ok: true, id: 'farm' })
    expect(workflow.configHash).toBe('h4')
    expect(workflow.config?.epics.find(({ id }) => id === 'welt')?.title).toBe('Welt 2')
  })

  it('„Im Repository speichern“ wartet auf das Schreiben davor', async () => {
    setup('local')
    fakeApi().workflow.storeConfigInRepo.mockResolvedValue({
      kind: 'saved',
      state: { config: base, source: 'repo', hash: 'h1' }
    } as never)
    void workflow.priorityWork.move({ kind: 'epics' }, ['welt', 'farm'])
    const stored = workflow.storeConfigInRepo()
    await new Promise((resolve) => setTimeout(resolve))
    expect(fakeApi().workflow.storeConfigInRepo).not.toHaveBeenCalled()
    await answer('local')
    expect((await stored).ok).toBe(true)
  })
})

describe('Abgelehnte Bewegung (workflow-board/61)', () => {
  it('verwirft auch eine Bewegung, die kommt, solange noch eine von vor der Ablehnung wartet', async () => {
    setup('repo', 'h1')
    const loose = { kind: 'features', epic: '' } as const
    const first = workflow.priorityWork.move(loose, ['notizen', 'ideen'])
    const between = workflow.epicWork.changeEpic('welt', 'Welt 2', '')
    const second = workflow.priorityWork.move(loose, ['notizen', 'ideen'])
    await new Promise((resolve) => setTimeout(resolve))
    await answer('repo', 'h2', 'changed')
    expect(await first).toEqual({ ok: false, reason: 'changed' })
    // Die Ansicht zeigt noch die Folge der wartenden Bewegung; eine Taste baut auf ihr auf.
    const late = workflow.priorityWork.move(loose, ['notizen', 'ideen'])
    await answer('repo', 'h3')
    expect(await between).toEqual({ ok: true, id: 'welt' })
    expect(await second).toEqual({ ok: false, reason: 'dropped' })
    expect(await late).toEqual({ ok: false, reason: 'dropped' })
    expect(calls()).toHaveLength(2)
  })

  it('verwirft die Bewegungen derselben Liste, die auf ihr aufbauten; die gespeicherte Folge ist die gezeigte', async () => {
    setup('repo', 'h1')
    const first = workflow.priorityWork.move({ kind: 'features', epic: '' }, ['notizen', 'ideen'])
    const second = workflow.priorityWork.move({ kind: 'features', epic: '' }, ['notizen', 'ideen'])
    const other = workflow.priorityWork.move({ kind: 'epics' }, ['welt', 'farm'])
    await new Promise((resolve) => setTimeout(resolve))
    await answer('repo', 'h2', 'changed')
    expect(await first).toEqual({ ok: false, reason: 'changed' })
    expect(await second).toEqual({ ok: false, reason: 'dropped' })
    // Die Bewegung einer anderen Liste baut nicht auf der abgelehnten auf und geht hinaus.
    expect(calls()).toHaveLength(2)
    expect(calls()[1]!.config.looseFeatures).toEqual([])
    await answer('repo', 'h3')
    expect(await other).toEqual({ ok: true })
    // Eine neue Bewegung nach dem Hinweis geht wieder hinaus.
    const again = workflow.priorityWork.move({ kind: 'features', epic: '' }, ['notizen', 'ideen'])
    await new Promise((resolve) => setTimeout(resolve))
    await answer('repo', 'h4')
    expect(await again).toEqual({ ok: true })
  })
})
