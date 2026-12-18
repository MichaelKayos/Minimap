import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { defaultConfig } from '@src/shared/workflow/config'
import type { WorkflowConfig, WorkflowConfigState } from '@src/shared/workflow/model'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { fakeApi } from '../../../api-module'
import { snapshot } from '../../../builders'
import { gameEpics, gameFeatures } from '../../../game-repo.testutil'

// Regeln der Dialoge „Epic eintragen“ und „Epic bearbeiten“ (aus EpicDialogs.test.ts, infrastructure/27).
const base = defaultConfig(
  { inbox: 'Eingang', clarify: 'Klären', ready: 'Bereit', build: 'Bauen', verify: 'Nachprüfen', closed: 'Geschlossen' },
  'a',
  'b',
  'c'
)

let workflow: ReturnType<typeof useWorkflowStateStore>

beforeEach(() => {
  setActivePinia(createPinia())
  workflow = useWorkflowStateStore()
  workflow.config = { ...base, epics: gameEpics }
  workflow.snapshot = snapshot({ features: gameFeatures })
  fakeApi().workflow.saveConfig.mockImplementation(({ config }) =>
    Promise.resolve({
      kind: 'saved',
      state: { config: config as WorkflowConfig, source: 'repo', hash: 'h2' } as WorkflowConfigState
    })
  )
})

describe('Epics eintragen und bearbeiten (workflow-board/50)', () => {
  it('sagt lesbar, wenn die ID aus einer von Hand geschriebenen epic:-Zeile keine gültige Epic-ID ist, und schreibt nichts', async () => {
    expect(await workflow.epicWork.addEpic('Mein Epic', '', 'Mein Epic')).toEqual({
      ok: false,
      message: expect.stringContaining('keine gültige Epic-ID')
    })
    expect(fakeApi().workflow.saveConfig).not.toHaveBeenCalled()
  })

  it('meldet einen geworfenen Fehler beim Speichern eines bearbeiteten Epics lesbar', async () => {
    fakeApi().workflow.saveConfig.mockRejectedValue(new Error('Verbindung weg'))
    expect(await workflow.epicWork.changeEpic('welt', 'Anders', '')).toEqual({
      ok: false,
      message: expect.stringContaining('Verbindung weg')
    })
  })
})
