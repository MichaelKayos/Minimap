import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { defaultConfig } from '@src/shared/workflow/config'
import { useMadeEpic } from '@src/renderer/src/composables/use-made-epic'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { NEW_EPIC, type EpicChoice } from '@src/renderer/src/workflow/epic-field'
import { fakeApi } from '../../../api-module'
import { snapshot } from '../../../builders'
import { gameEpics, gameFeatures } from '../../../game-repo.testutil'

const base = defaultConfig(
  { inbox: 'Eingang', clarify: 'Klären', ready: 'Bereit', build: 'Bauen', verify: 'Nachprüfen', closed: 'Geschlossen' },
  'a',
  'b',
  'c'
)

beforeEach(() => {
  setActivePinia(createPinia())
  const workflow = useWorkflowStateStore()
  workflow.config = { ...base, epics: gameEpics }
  workflow.snapshot = snapshot({ features: gameFeatures })
})

describe('useMadeEpic (aus FeatureDialogs.epic.test.ts, infrastructure/27)', () => {
  it('lässt „Neues Epic …“ gewählt und merkt nichts, wenn das Epic nicht gespeichert werden konnte', async () => {
    fakeApi().workflow.saveConfig.mockResolvedValue({
      kind: 'failed',
      reason: 'no-space',
      entry: '.minimap/workflow.json'
    })
    const made = useMadeEpic()
    const choice = ref<EpicChoice>({ value: NEW_EPIC, title: 'Eigenes', description: '' })
    expect(await made.chosenId(choice)).toEqual({
      ok: false,
      message: expect.stringContaining('.minimap/workflow.json: Es ist kein Speicherplatz mehr frei.')
    })
    expect(choice.value.value).toBe(NEW_EPIC)
    expect(made.made.value).toBeUndefined()
  })
})
