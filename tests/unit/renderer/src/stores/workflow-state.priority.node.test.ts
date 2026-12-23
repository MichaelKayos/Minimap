import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { defaultConfig } from '@src/shared/workflow/config'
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
let hash = 0
const state = (config: WorkflowConfig): WorkflowConfigState =>
  ({ config, source: 'repo', hash: `h${++hash}` }) as WorkflowConfigState

let workflow: ReturnType<typeof useWorkflowStateStore>

beforeEach(() => {
  hash = 0
  setActivePinia(createPinia())
  workflow = useWorkflowStateStore()
  workflow.useConfigState(state(base))
  workflow.snapshot = snapshot({ features: gameFeatures })
  fakeApi().workflow.saveConfig.mockImplementation(({ config }) =>
    Promise.resolve({ kind: 'saved', state: state(config as WorkflowConfig) })
  )
})

const calls = () => fakeApi().workflow.saveConfig.mock.calls.map(([input]) => input)

describe('Priorität schreiben (workflow-board/61): eine Bewegung, eine Liste', () => {
  it('schreibt die Reihenfolge der Epics mit dem gelesenen Stand der Datei', async () => {
    const next = ['welt', 'farm', ...gameEpics.slice(2).map(({ id }) => id)]
    expect(await workflow.priorityWork.move({ kind: 'epics' }, next)).toEqual({ ok: true })
    expect(calls()).toHaveLength(1)
    expect(calls()[0]!.hash).toBe('h1')
    expect(calls()[0]!.config.epics.map(({ id }) => id)).toEqual(next)
    expect(workflow.config?.epics[0]?.id).toBe('welt')
  })

  it('schreibt die Features eines Epics und die ohne Epic je in ihre Liste', async () => {
    await workflow.priorityWork.move({ kind: 'features', epic: 'welt' }, ['karte', 'dorf', 'wege', 'wetter', 'hoehlen'])
    expect(workflow.config?.epics.find(({ id }) => id === 'welt')?.features).toEqual([
      'karte',
      'dorf',
      'wege',
      'wetter',
      'hoehlen'
    ])
    await workflow.priorityWork.move({ kind: 'features', epic: '' }, ['notizen', 'ideen'])
    expect(workflow.config?.looseFeatures).toEqual(['notizen', 'ideen'])
    // Die zweite Bewegung ließ die Liste der ersten stehen.
    expect(calls()[1]!.config.epics.find(({ id }) => id === 'welt')?.features).toEqual([
      'karte',
      'dorf',
      'wege',
      'wetter',
      'hoehlen'
    ])
  })

  it('schreibt nacheinander: die zweite Bewegung baut auf dem Stand nach der ersten auf', async () => {
    const first = workflow.priorityWork.move({ kind: 'features', epic: '' }, ['notizen', 'ideen'])
    const second = workflow.priorityWork.move({ kind: 'epics' }, [
      'spaeter',
      ...gameEpics.slice(0, -1).map(({ id }) => id)
    ])
    expect(await Promise.all([first, second])).toEqual([{ ok: true }, { ok: true }])
    expect(calls()[1]!.hash).toBe('h2')
    expect(calls()[1]!.config.looseFeatures).toEqual(['notizen', 'ideen'])
  })

  it('nennt den Grund, wenn sich die Datei inzwischen geändert hat; der neue Stand gilt', async () => {
    const theirs = { ...base, epics: gameEpics.slice(1) }
    fakeApi().workflow.saveConfig.mockResolvedValue({ kind: 'changed', state: state(theirs) })
    expect(await workflow.priorityWork.move({ kind: 'epics' }, ['welt', 'farm'])).toEqual({
      ok: false,
      reason: 'changed'
    })
    expect(workflow.config?.epics[0]?.id).toBe('welt')
  })

  it('nennt einen Schreibfehler, ungültige Konfiguration und eine abgelehnte Anfrage als Grund', async () => {
    fakeApi().workflow.saveConfig.mockResolvedValueOnce({ kind: 'failed', reason: 'denied' } as never)
    expect(await workflow.priorityWork.move({ kind: 'epics' }, ['welt'])).toEqual({ ok: false, reason: 'failed' })
    fakeApi().workflow.saveConfig.mockResolvedValueOnce({ kind: 'invalid', problems: [] } as never)
    expect(await workflow.priorityWork.move({ kind: 'epics' }, ['welt'])).toEqual({ ok: false, reason: 'invalid' })
    fakeApi().workflow.saveConfig.mockRejectedValueOnce(new Error('weg'))
    expect(await workflow.priorityWork.move({ kind: 'epics' }, ['welt'])).toEqual({ ok: false, reason: 'failed' })
  })

  it('schreibt nichts ohne Konfiguration und nichts für ein Epic ohne Eintrag', async () => {
    expect(await workflow.priorityWork.move({ kind: 'features', epic: 'aussenwelt' }, ['portale'])).toEqual({
      ok: false,
      reason: 'unlisted'
    })
    workflow.config = undefined
    expect(await workflow.priorityWork.move({ kind: 'epics' }, ['welt'])).toEqual({ ok: false, reason: 'not-ready' })
    expect(calls()).toHaveLength(0)
  })
})
