import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'
import { defaultConfig } from '../../../../../src/shared/workflow/config'
import { useWorkflowStore } from '../../../../../src/renderer/src/stores/workflow'
import { feature, snapshot } from '../../../builders'
import { gameEpics, gameFeatures } from '../../../game-repo.testutil'

const titles = {
  inbox: 'Eingang',
  clarify: 'Klären',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachprüfen',
  closed: 'Geschlossen'
}

let workflow: ReturnType<typeof useWorkflowStore>

beforeEach(() => {
  setActivePinia(createPinia())
  workflow = useWorkflowStore()
  workflow.config = { ...defaultConfig(titles, 'a', 'b', 'c'), epics: gameEpics }
  workflow.snapshot = snapshot({ features: gameFeatures })
})

describe('Epic öffnen (workflow-board/49)', () => {
  it('zeigt die Seite des Epics ohne die Suche der Übersicht und kehrt nach oben zurück', () => {
    workflow.showFeatures()
    workflow.featureQuery = 'gamepad'
    workflow.showEpic('welt')
    expect(workflow.view).toBe('features')
    expect(workflow.epicId).toBe('welt')
    expect(workflow.backEpic).toEqual({ id: 'welt', title: 'Welt' })
    expect(workflow.featureQuery).toBe('')

    workflow.featureQuery = 'dorf'
    workflow.showFeatures()
    expect(workflow.epicId).toBeUndefined()
    expect(workflow.featureQuery).toBe('')
  })

  it('behält die Suche der Übersicht beim Weg ins Board und zurück, wenn kein Epic im Spiel ist', () => {
    workflow.showFeatures()
    workflow.featureQuery = 'gamepad'
    workflow.showBoard('gamepad')
    workflow.showFeatures()
    expect(workflow.featureQuery).toBe('gamepad')
  })

  it('führt ein aus dem Epic geöffnetes Feature mit „zurück“ ins Epic', () => {
    workflow.showEpic('steuerung')
    workflow.showBoard('gamepad')
    expect(workflow.view).toBe('board')
    expect(workflow.backEpic).toEqual({ id: 'steuerung', title: 'Steuerung' })
    workflow.showParent()
    expect(workflow.view).toBe('features')
    expect(workflow.epicId).toBe('steuerung')
    // Alt+← noch einmal: eine Ebene hoch ins Feature Backlog.
    workflow.showParent()
    expect(workflow.epicId).toBeUndefined()
    expect(workflow.view).toBe('features')
  })

  it('führt aus der Übersicht oder der Suche geöffnet, und für ein Feature eines anderen Epics, ins Feature Backlog', () => {
    workflow.showFeatures()
    workflow.showBoard('gamepad')
    expect(workflow.backEpic).toBeUndefined()
    workflow.showEpic('welt')
    // Etwa aus einer Session zum Ticket eines Features außerhalb des Epics.
    workflow.showBoard('kamera')
    expect(workflow.epicId).toBeUndefined()
    workflow.showParent()
    expect(workflow.view).toBe('features')
  })

  it('nennt auf dem Board kein Epic mehr, wenn das Feature inzwischen zu einem anderen gehört oder keines mehr hat (workflow-board/50)', () => {
    workflow.showEpic('welt')
    workflow.showBoard('dorf')
    expect(workflow.backEpic).toEqual({ id: 'welt', title: 'Welt' })
    workflow.snapshot = snapshot({
      features: gameFeatures.map((one) => (one.id === 'dorf' ? { ...one, epic: 'farm' } : one))
    })
    expect(workflow.backEpic).toBeUndefined()
    workflow.showParent()
    expect(workflow.view).toBe('features')
    expect(workflow.epicId).toBeUndefined()
  })

  it('nennt ein Epic ohne Eintrag bei seiner ID', () => {
    workflow.showEpic('aussenwelt')
    expect(workflow.backEpic).toEqual({ id: 'aussenwelt', title: 'aussenwelt' })
  })

  it('springt still nach oben, wenn das Epic verschwindet, im Board wie auf der Seite des Epics', async () => {
    workflow.showEpic('welt')
    workflow.featureQuery = 'x'
    workflow.config = { ...workflow.config!, epics: gameEpics.filter(({ id }) => id !== 'welt') }
    // Seine Features tragen `epic: welt` weiter: Das Epic bleibt, nur ohne Eintrag.
    await nextTick()
    expect(workflow.backEpic).toEqual({ id: 'welt', title: 'welt' })

    workflow.snapshot = snapshot({ features: gameFeatures.filter(({ epic }) => epic !== 'welt') })
    await nextTick()
    expect(workflow.epicId).toBeUndefined()
    expect(workflow.view).toBe('features')
    expect(workflow.featureQuery).toBe('')
  })

  it('wartet mit dem Urteil, bis Stand und Konfiguration gelesen sind', async () => {
    const fresh = useWorkflowStore(createPinia())
    fresh.showEpic('welt')
    fresh.snapshot = snapshot({ features: gameFeatures })
    await nextTick()
    expect(fresh.epicId).toBe('welt')
    expect(fresh.backEpic).toBeUndefined()
  })

  it('merkt sich das Epic nicht über „Alle Sessions“ hinaus', () => {
    workflow.showEpic('welt')
    workflow.close()
    expect(workflow.epicId).toBeUndefined()
  })

  it('geht von der Übersicht aus nirgends hin, vom Board ohne Epic ins Feature Backlog', () => {
    workflow.showFeatures()
    workflow.showParent()
    expect(workflow.view).toBe('features')
    workflow.snapshot = snapshot({ features: [feature({ id: 'solo' })] })
    workflow.showBoard('solo')
    workflow.showParent()
    expect(workflow.view).toBe('features')
  })
})
