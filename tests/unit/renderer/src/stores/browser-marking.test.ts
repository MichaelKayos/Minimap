import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { browser } from '@src/shared/contract/browser'
import type { MarkedElement } from '@src/shared/browser-marking'
import { escapeStep, pagePoint, roleWord, surfaceRect } from '@src/renderer/src/browser/marking'
import { messagesFor } from '@src/shared/i18n'
import { useBrowserMarkingStore } from '@src/renderer/src/stores/browser-marking'
import { useBrowserTabsStore } from '@src/renderer/src/stores/browser-tabs'
import { fakeApi } from '../../../api-module'

const marked = (backendNodeId: number, documentEpoch = 4): MarkedElement => ({
  backendNodeId,
  documentEpoch,
  box: { x: 0, y: 0, width: 10, height: 10 },
  anchor: {
    route: '/',
    viewport: { width: 1440, height: 900 },
    tag: 'button',
    role: 'button',
    name: `Knopf ${backendNodeId}`,
    classes: [],
    ancestors: [],
    path: [],
    box: { x: 0, y: 0, width: 10, height: 10 },
    styles: {},
    keys: []
  }
})

beforeEach(() => {
  setActivePinia(createPinia())
})

async function marking(mode: 'elements' | 'area' = 'elements') {
  const tabs = useBrowserTabsStore()
  tabs.activeId = 't1'
  tabs.setMode(mode)
  const store = useBrowserMarkingStore()
  await nextTick()
  store.setSeen({ tabId: 't1', documentEpoch: 4, viewport: { width: 1440, height: 900 } })
  await nextTick()
  return { tabs, store }
}

describe('Markieren: Umrechnung und Esc (design-studio/13)', () => {
  it('rechnet mit der Layoutgröße des Bildes: Anpassen bei Zoom 1,5 sieht 1,5 CSS-Pixel je Pixel der Fläche', () => {
    const surface = { x: 100, y: 50, width: 800, height: 600 }
    expect(pagePoint({ x: 500, y: 350 }, surface, { width: 1200, height: 900 })).toEqual({ x: 600, y: 450 })
    expect(surfaceRect({ x: 600, y: 450, width: 300, height: 150 }, surface, { width: 1200, height: 900 })).toEqual({
      x: 400,
      y: 300,
      width: 200,
      height: 100
    })
    expect(pagePoint({ x: 1, y: 1 }, { ...surface, width: 0 }, { width: 1, height: 1 })).toBeUndefined()
  })

  it('Esc zweistufig: zuerst die Auswahl, dann der Modus; im Durchsuchen nichts', () => {
    expect(escapeStep('elements', true)).toBe('clear')
    expect(escapeStep('area', false)).toBe('leave')
    expect(escapeStep('browse', true)).toBe('none')
  })

  it('nennt die Rolle eines Ziels als Wort; eine unbekannte bleibt, ein Name aus dem Prototyp von Object nicht', () => {
    const roles = messagesFor('de').browser.marking.roles
    expect(roleWord(roles, 'heading')).toBe('Überschrift')
    expect(roleWord(messagesFor('en').browser.marking.roles, 'searchbox')).toBe('Search field')
    expect(roleWord(roles, 'treegrid')).toBe('treegrid')
    expect(roleWord(roles, 'constructor')).toBe('constructor')
  })
})

describe('Markier-Store (design-studio/13)', () => {
  it('wählt und löst Ziele mit der Generation des Bildes, höchstens 8', async () => {
    const { store } = await marking()
    let next = 0
    fakeApi().answer(browser.pick, () => marked(++next))
    for (let index = 0; index < 8; index++) await store.pick({ x: index, y: 0 })
    expect(fakeApi().browser.pick).toHaveBeenCalledWith({ tabId: 't1', documentEpoch: 4, point: { x: 0, y: 0 } })
    expect(store.targets).toHaveLength(8)
    await store.pick({ x: 9, y: 0 })
    expect(store.targets).toHaveLength(8)
    expect(store.problem).toBe('limit')
    fakeApi().answer(browser.pick, () => marked(3))
    await store.pick({ x: 3, y: 0 })
    expect(store.targets.map((target) => target.backendNodeId)).toEqual([1, 2, 4, 5, 6, 7, 8])
    expect(store.problem).toBeUndefined()
  })

  it('leert die Auswahl bei einem neuen Bild und meldet veraltet, statt die alte Kennung zu nutzen', async () => {
    const { store } = await marking()
    fakeApi().answer(browser.pick, () => marked(1))
    await store.pick({ x: 1, y: 1 })
    fakeApi().answer(browser.pick, () => ({ reason: 'stale-document' }))
    await store.pick({ x: 1, y: 1 })
    expect(store.targets).toEqual([])
    expect(store.stale).toBe(1)
    fakeApi().answer(browser.pick, () => marked(1))
    await store.pick({ x: 1, y: 1 })
    store.setSeen({ tabId: 't1', documentEpoch: 5, viewport: { width: 1440, height: 900 } })
    await nextTick()
    expect(store.targets).toEqual([])
  })

  it('wählt über die Elementliste und meldet „Kommentar hinzufügen“ nur mit Auswahl', async () => {
    const { store } = await marking()
    fakeApi().answer(browser.candidates, () => [{ backendNodeId: 2, role: 'button', name: 'Kunde anlegen' }])
    fakeApi().answer(browser.pickNode, () => marked(2))
    await store.loadCandidates()
    expect(store.candidates).toEqual([{ backendNodeId: 2, role: 'button', name: 'Kunde anlegen' }])
    void store.requestComment()
    expect(store.commentRequest).toBeUndefined()
    await store.toggleCandidate(2)
    expect(store.chosen(2)).toBe(true)
    void store.requestComment()
    expect(store.commentRequest).toMatchObject({ seq: 1, tabId: 't1', documentEpoch: 4, kind: 'elements' })
    await store.toggleCandidate(2)
    expect(store.targets).toEqual([])
    expect(fakeApi().browser.pickNode).toHaveBeenCalledTimes(1)
  })

  it('wirkt Esc im Gast wie Esc in der App: leert zuerst die Auswahl, dann verlässt es den Modus', async () => {
    const { tabs, store } = await marking()
    store.follow()
    fakeApi().answer(browser.pick, () => marked(1))
    await store.pick({ x: 1, y: 1 })
    fakeApi().emit('browser.escape', { tabId: 't1' })
    expect(store.targets).toEqual([])
    expect(tabs.mode).toBe('elements')
    fakeApi().emit('browser.escape', { tabId: 't1' })
    expect(tabs.mode).toBe('browse')
    expect(store.escape()).toBe(false)
  })
})

describe('Bereich und Aufnahme (design-studio/14)', () => {
  const capture = {
    captureId: 'cp-000000000000000000',
    documentEpoch: 4,
    viewport: { width: 1440, height: 900 },
    rect: { x: 10, y: 20, width: 100, height: 50 },
    size: { width: 200, height: 100 },
    scale: 2,
    bytes: 1234
  }

  it('nimmt beim „Kommentar hinzufügen“ den Bereich auf und meldet ihn mit Aufnahme', async () => {
    const { store } = await marking('area')
    fakeApi().answer(browser.capture, () => capture)
    await store.requestComment()
    expect(fakeApi().browser.capture).not.toHaveBeenCalled()
    store.setArea(capture.rect)
    expect(store.hasSelection).toBe(true)
    await store.requestComment()
    expect(fakeApi().browser.capture).toHaveBeenCalledWith({ tabId: 't1', documentEpoch: 4, rect: capture.rect })
    expect(store.commentRequest).toMatchObject({
      kind: 'area',
      area: capture.rect,
      capture: { captureId: capture.captureId }
    })
  })

  it('nennt eine abgewiesene Aufnahme als Wort und meldet keinen Kommentar', async () => {
    const { store } = await marking('area')
    store.setArea(capture.rect)
    fakeApi().answer(browser.capture, () => ({ reason: 'over-budget' }))
    await store.requestComment()
    expect(store.problem).toBe('over-budget')
    expect(store.commentRequest).toBeUndefined()
    fakeApi().answer(browser.capture, () => ({ reason: 'stale-document' }))
    await store.requestComment()
    expect(store.area).toBeUndefined()
    expect(store.stale).toBe(1)
  })

  it('Esc leert zuerst den Bereich, dann verlässt es den Modus', async () => {
    const { tabs, store } = await marking('area')
    store.setArea(capture.rect)
    expect(store.escape()).toBe(true)
    expect(store.area).toBeUndefined()
    expect(tabs.mode).toBe('area')
    store.escape()
    expect(tabs.mode).toBe('browse')
  })
})
