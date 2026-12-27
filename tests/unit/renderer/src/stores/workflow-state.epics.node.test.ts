import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { defaultConfig } from '@src/shared/workflow/config'
import type { WorkflowConfig, WorkflowConfigState } from '@src/shared/workflow/model'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { fakeApi } from '../../../api-module'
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
const base = defaultConfig(titles, 'a', 'b', 'c')
const saved = (config: WorkflowConfig): { kind: 'saved'; state: WorkflowConfigState } => ({
  kind: 'saved',
  state: { config, source: 'repo', hash: 'h2' } as WorkflowConfigState
})

let workflow: ReturnType<typeof useWorkflowStateStore>

beforeEach(() => {
  setActivePinia(createPinia())
  workflow = useWorkflowStateStore()
  workflow.config = { ...base, epics: gameEpics }
  workflow.snapshot = snapshot({ features: gameFeatures.map((one) => ({ ...one, specHash: `hash-${one.id}` })) })
  fakeApi().workflow.saveConfig.mockImplementation(({ config }) => Promise.resolve(saved(config as WorkflowConfig)))
})

const savedEpics = () => fakeApi().workflow.saveConfig.mock.calls.at(-1)![0].config.epics

describe('Epics anlegen (workflow-board/50)', () => {
  it('leitet die ID aus dem Titel ab und hängt das Epic ans Ende der Liste', async () => {
    expect(await workflow.epicWork.addEpic('  Farm und Wirtschaft 2 ', ' Ein\nSatz. ')).toEqual({
      ok: true,
      id: 'farm-und-wirtschaft-2'
    })
    expect(savedEpics().at(-1)).toEqual({
      id: 'farm-und-wirtschaft-2',
      title: 'Farm und Wirtschaft 2',
      description: 'Ein Satz.',
      features: []
    })
    expect(savedEpics()).toHaveLength(gameEpics.length + 1)
    expect(workflow.config?.epics.at(-1)?.id).toBe('farm-und-wirtschaft-2')
  })

  it('hängt bei einer vergebenen ID -2, -3 … an, auch wenn sie nur in einer epic:-Zeile steht', async () => {
    expect(await workflow.epicWork.addEpic('Welt', '')).toEqual({ ok: true, id: 'welt-2' })
    expect(await workflow.epicWork.addEpic('Welt', '')).toEqual({ ok: true, id: 'welt-3' })
    // `aussenwelt` hat keinen Eintrag, ein Feature nennt es aber.
    expect(await workflow.epicWork.addEpic('Aussenwelt', '')).toEqual({ ok: true, id: 'aussenwelt-2' })
  })

  it('schickt den gelesenen Stand der Datei mit, damit nichts überschrieben wird', async () => {
    workflow.configHash = 'h1'
    await workflow.epicWork.addEpic('Neu', '')
    expect(fakeApi().workflow.saveConfig.mock.calls[0]![0].hash).toBe('h1')
    // Der neue Stand gilt für das nächste Schreiben.
    expect(workflow.configHash).toBe('h2')
  })

  it('schreibt nichts, wenn sich die Konfiguration inzwischen geändert hat, und sagt es', async () => {
    fakeApi().workflow.saveConfig.mockResolvedValue({
      kind: 'changed',
      state: { config: { ...base, epics: [] }, source: 'repo', hash: 'h9' } as WorkflowConfigState
    })
    const result = await workflow.epicWork.addEpic('Neu', '')
    expect(result).toEqual({ ok: false, message: expect.stringContaining('wurde inzwischen geändert') })
  })

  it('trägt ein nur über epic: bekanntes Epic mit seiner ID ein', async () => {
    expect(await workflow.epicWork.addEpic('Außenwelt', 'Portale.', 'aussenwelt')).toEqual({
      ok: true,
      id: 'aussenwelt'
    })
    expect(savedEpics().at(-1)).toEqual({ id: 'aussenwelt', title: 'Außenwelt', description: 'Portale.', features: [] })
  })

  it('behält beim Bearbeiten die Priorität des Epics und looseFeatures (workflow-board/60)', async () => {
    workflow.config = {
      ...base,
      epics: gameEpics.map((one) => (one.id === 'welt' ? { ...one, features: ['karte', 'dorf'] } : one)),
      looseFeatures: ['notizen']
    }
    expect(await workflow.epicWork.changeEpic('welt', 'Weltkarte', 'Neu.')).toEqual({ ok: true, id: 'welt' })
    expect(savedEpics().find(({ id }) => id === 'welt')?.features).toEqual(['karte', 'dorf'])
    expect(fakeApi().workflow.saveConfig.mock.calls.at(-1)![0].config.looseFeatures).toEqual(['notizen'])
  })

  it('ändert beim Bearbeiten Titel und Beschreibung, nie die ID und keine spec.md', async () => {
    expect(await workflow.epicWork.changeEpic('welt', 'Weltkarte', 'Neu.')).toEqual({ ok: true, id: 'welt' })
    expect(savedEpics().find(({ id }) => id === 'welt')).toEqual({
      id: 'welt',
      title: 'Weltkarte',
      description: 'Neu.',
      features: []
    })
    expect(savedEpics().map(({ id }) => id)).toEqual(gameEpics.map(({ id }) => id))
    expect(fakeApi().workflow.assignEpic).not.toHaveBeenCalled()
  })

  it('meldet beim Bearbeiten eines inzwischen gelöschten Epics einen Fehler und schreibt nichts', async () => {
    workflow.config = { ...workflow.config!, epics: gameEpics.filter(({ id }) => id !== 'welt') }
    expect(await workflow.epicWork.changeEpic('welt', 'Weltkarte', 'Neu.')).toEqual({
      ok: false,
      message: 'Das Epic gibt es nicht mehr.'
    })
    expect(fakeApi().workflow.saveConfig).not.toHaveBeenCalled()
  })

  it('nimmt ein leeres, eben angelegtes Epic wieder heraus, ein Epic mit Features nicht', async () => {
    await workflow.epicWork.addEpic('Neu', '')
    await workflow.epicWork.discardEmptyEpic('neu')
    expect(savedEpics().map(({ id }) => id)).toEqual(gameEpics.map(({ id }) => id))
    fakeApi().workflow.saveConfig.mockClear()
    await workflow.epicWork.discardEmptyEpic('welt')
    expect(fakeApi().workflow.saveConfig).not.toHaveBeenCalled()
  })

  it('meldet einen Fehler beim Speichern der Konfiguration', async () => {
    fakeApi().workflow.saveConfig.mockResolvedValue({
      kind: 'failed',
      reason: 'no-space',
      entry: '.minimap/workflow.json'
    })
    expect(await workflow.epicWork.addEpic('Neu', '')).toEqual({
      ok: false,
      message: expect.stringContaining('.minimap/workflow.json: Es ist kein Speicherplatz mehr frei.')
    })
    fakeApi().workflow.saveConfig.mockRejectedValue(new Error('Verbindung weg'))
    expect(await workflow.epicWork.addEpic('Neu', '')).toEqual({
      ok: false,
      message: expect.stringContaining('Verbindung weg')
    })
  })
})

describe('Features zuordnen und Epic löschen (workflow-board/50)', () => {
  it('ordnet mit dem gelesenen Stand der spec.md zu und nennt Features, deren spec.md sich geändert hat', async () => {
    fakeApi().workflow.assignEpic.mockResolvedValue([
      { feature: 'ideen', result: { kind: 'saved' } },
      { feature: 'notizen', result: { kind: 'changed' } }
    ])
    expect(await workflow.epicWork.assign(['ideen', 'notizen'], 'welt')).toEqual({
      ok: true,
      saved: 1,
      failed: ['Notizen'],
      failedIds: ['notizen']
    })
    expect(fakeApi().workflow.assignEpic).toHaveBeenCalledWith({
      epic: 'welt',
      features: [
        { feature: 'ideen', hash: 'hash-ideen' },
        { feature: 'notizen', hash: 'hash-notizen' }
      ]
    })
  })

  it('löscht den Eintrag und die Zeile epic: aller Features, sonst nichts', async () => {
    fakeApi().workflow.assignEpic.mockImplementation(({ features }) =>
      Promise.resolve(features.map(({ feature: id }) => ({ feature: id, result: { kind: 'saved' as const } })))
    )
    const result = await workflow.epicWork.removeEpic('steuerung')
    expect(result).toEqual({ ok: true, failed: [], members: 3 })
    expect(savedEpics().map(({ id }) => id)).not.toContain('steuerung')
    expect(savedEpics()).toHaveLength(gameEpics.length - 1)
    expect(fakeApi().workflow.assignEpic).toHaveBeenCalledWith({
      epic: '',
      features: ['gamepad', 'zuschauer', 'tastatur'].map((id) => ({ feature: id, hash: `hash-${id}` }))
    })
  })

  it('entfernt den Eintrag auch dann, wenn eine spec.md scheitert, und nennt das Feature', async () => {
    fakeApi().workflow.assignEpic.mockResolvedValue([
      { feature: 'gamepad', result: { kind: 'saved' } },
      { feature: 'zuschauer', result: { kind: 'changed' } },
      { feature: 'tastatur', result: { kind: 'failed', reason: 'locked', entry: 'tastatur/spec.md' } }
    ])
    expect(await workflow.epicWork.removeEpic('steuerung')).toEqual({
      ok: true,
      failed: ['Zuschauer', 'Tastatur'],
      members: 3
    })
    expect(workflow.config?.epics.map(({ id }) => id)).not.toContain('steuerung')
  })

  it('nennt alle Features, wenn das Schreiben der spec.md ganz fehlschlägt', async () => {
    fakeApi().workflow.assignEpic.mockRejectedValue(new Error('weg'))
    expect(await workflow.epicWork.removeEpic('darstellung')).toEqual({
      ok: true,
      failed: ['Kamera', 'Licht'],
      members: 2
    })
  })

  it('fasst keine spec.md an, wenn der Eintrag nicht entfernt werden konnte', async () => {
    fakeApi().workflow.saveConfig.mockResolvedValue({
      kind: 'changed',
      state: { config: workflow.config, source: 'repo', hash: 'h9' } as WorkflowConfigState
    })
    expect((await workflow.epicWork.removeEpic('steuerung')).ok).toBe(false)
    expect(fakeApi().workflow.assignEpic).not.toHaveBeenCalled()
  })

  it('löscht ein leeres Epic ohne ein Feature anzufassen', async () => {
    workflow.snapshot = snapshot({ features: [feature({ id: 'a', epic: '' })] })
    expect(await workflow.epicWork.removeEpic('spaeter')).toEqual({ ok: true, failed: [], members: 0 })
    expect(fakeApi().workflow.assignEpic).not.toHaveBeenCalled()
  })
})
