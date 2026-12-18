import { describe, expect, it } from 'vitest'
import { attachBuild, fail, finish } from '@src/renderer/src/sessions/start-steps'
import {
  closesDrawerOn,
  fileSessionContext,
  isFullscreen,
  mainArea,
  showsFeaturesAfterBack,
  startsInTerminal,
  unfinishedBuild,
  workspaceFocusTarget
} from '@src/renderer/src/frame/workspace-view'

describe('isFullscreen', () => {
  const none = { layout: undefined, newSessionShown: false }
  it('eine Anordnung, auch nur mit einem leeren Feld, oder die neue Session füllen den Hauptbereich', () => {
    expect(isFullscreen(none)).toBe(false)
    expect(isFullscreen({ ...none, layout: { root: { kind: 'pane', id: 'p1' }, active: 'p1' } })).toBe(true)
    expect(isFullscreen({ ...none, newSessionShown: true })).toBe(true)
  })
})

describe('showsFeaturesAfterBack', () => {
  const none = { layout: undefined, newSessionShown: false }
  it('nur wenn nach dem Zurück nichts mehr den Hauptbereich füllt', () => {
    expect(showsFeaturesAfterBack(none)).toBe(true)
    expect(showsFeaturesAfterBack({ ...none, layout: { root: { kind: 'pane', id: 'p1' }, active: 'p1' } })).toBe(false)
    expect(showsFeaturesAfterBack({ ...none, newSessionShown: true })).toBe(false)
  })
})

describe('unfinishedBuild', () => {
  it('nur solange der Aufbau läuft oder scheiterte', () => {
    const running = attachBuild(0)
    expect(unfinishedBuild(running)).toBe(running)
    const failed = fail(running, 'weg', 1)
    expect(unfinishedBuild(failed)).toBe(failed)
    expect(unfinishedBuild(finish(running, 1))).toBeUndefined()
    expect(unfinishedBuild(undefined)).toBeUndefined()
  })
})

describe('startsInTerminal', () => {
  const state = { newSessionShown: true, newSession: { inTerminal: true } }
  it('nur die neue Session im Vollbild, die im Terminal fragt, solange sie nicht scheiterte', () => {
    expect(startsInTerminal(state)).toBe(true)
    expect(startsInTerminal({ ...state, newSessionShown: false })).toBe(false)
    expect(startsInTerminal({ ...state, newSession: {} })).toBe(false)
    expect(startsInTerminal({ ...state, newSession: undefined })).toBe(false)
    expect(startsInTerminal({ ...state, newSession: { inTerminal: true, failure: { text: 'x' } } })).toBe(false)
  })
})

describe('fileSessionContext', () => {
  it('nennt eine Datei, bei mehreren ihre Zahl', () => {
    expect(fileSessionContext(['src/a.ts'])).toBe('Mit der Datei src/a.ts')
    expect(fileSessionContext(['a', 'b', 'c'])).toBe('Mit 3 Dateien')
  })
})

describe('closesDrawerOn', () => {
  const esc = { key: 'Escape', defaultPrevented: false }
  it('Esc schließt die offene Seitenleiste', () => {
    expect(closesDrawerOn(esc, true)).toBe(true)
  })

  it('nicht ohne Seitenleiste, mit anderer Taste oder wenn Esc schon behandelt ist', () => {
    expect(closesDrawerOn(esc, false)).toBe(false)
    expect(closesDrawerOn({ key: 'a', defaultPrevented: false }, true)).toBe(false)
    expect(closesDrawerOn({ ...esc, defaultPrevented: true }, true)).toBe(false)
  })
})

describe('workspaceFocusTarget (infrastructure/27)', () => {
  it('im Vollbild zuerst Terminal oder Vorschau, in der Einzelansicht ersatzweise das Feld; sonst das Raster', () => {
    expect(workspaceFocusTarget({ fullscreen: true, hasDetail: false })).toEqual([true])
    expect(workspaceFocusTarget({ fullscreen: true, hasDetail: true })).toEqual([true, false])
    expect(workspaceFocusTarget({ fullscreen: false, hasDetail: true })).toEqual([])
  })
})

describe('mainArea: was den Hauptbereich füllt (infrastructure/27)', () => {
  const view = {
    layout: undefined,
    newSessionShown: false,
    page: undefined as string | undefined,
    arrangement: undefined as unknown,
    detail: undefined as unknown,
    activeTerminal: undefined as string | undefined,
    activeReading: 'lesen' as string | undefined
  }

  it('Vollbild verdeckt das Raster, eine Seite auch; eine Anordnung oder Einzelansicht zeigt die Felder', () => {
    expect(mainArea(view, undefined)).toMatchObject({ fullscreen: false, overviewHidden: false, showLayout: false })
    expect(mainArea({ ...view, newSessionShown: true }, undefined)).toMatchObject({
      fullscreen: true,
      overviewHidden: true
    })
    expect(mainArea({ ...view, page: 'archive' }, undefined)).toMatchObject({ fullscreen: false, overviewHidden: true })
    expect(mainArea({ ...view, arrangement: {} }, undefined).showLayout).toBe(true)
    expect(mainArea({ ...view, detail: {} }, undefined).showLayout).toBe(true)
  })

  it('der Dialog „Neue Session“ liegt über dem Raster, andere Dialoge nicht', () => {
    expect(mainArea(view, 'new-session').newSessionOpen).toBe(true)
    expect(mainArea(view, 'rename').newSessionOpen).toBe(false)
    expect(mainArea(view, undefined).newSessionOpen).toBe(false)
  })

  it('hervorgehoben ist das Terminal des aktiven Feldes, sonst das gelesene', () => {
    expect(mainArea(view, undefined).activeContextSessionId).toBe('lesen')
    expect(mainArea({ ...view, activeTerminal: 'terminal' }, undefined).activeContextSessionId).toBe('terminal')
  })
})
