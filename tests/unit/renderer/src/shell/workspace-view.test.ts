import { describe, expect, it } from 'vitest'
import { attachBuild, fail, finish } from '../../../../../src/renderer/src/start/start-steps'
import {
  closesDrawerOn,
  fileSessionContext,
  isFullscreen,
  showsFeaturesAfterBack,
  startsInTerminal,
  unfinishedBuild
} from '../../../../../src/renderer/src/shell/workspace-view'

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
    expect(fileSessionContext(['src/a.ts'])).toMatch(/^Mit der Datei src\/a\.ts\./)
    expect(fileSessionContext(['a', 'b', 'c'])).toMatch(/^Mit 3 Dateien\./)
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
