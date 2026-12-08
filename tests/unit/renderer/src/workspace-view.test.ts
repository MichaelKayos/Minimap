import { describe, expect, it, vi } from 'vitest'
import { session } from '../../builders'
import { attachBuild, fail, finish } from '../../../../src/renderer/src/start-steps'
import {
  backTarget,
  closesDrawerOn,
  contextSessionIds,
  fileSessionContext,
  isFullscreen,
  showsBgHint,
  showsFeaturesAfterBack,
  startsInTerminal,
  unfinishedBuild
} from '../../../../src/renderer/src/workspace-view'

describe('isFullscreen', () => {
  const none = { activeId: undefined, readingId: undefined, previewPath: undefined, newSessionShown: false }
  it('Terminal, Leseansicht, Vorschau oder die neue Session füllen den Hauptbereich', () => {
    expect(isFullscreen(none)).toBe(false)
    expect(isFullscreen({ ...none, activeId: 'a' })).toBe(true)
    expect(isFullscreen({ ...none, readingId: 'a' })).toBe(true)
    expect(isFullscreen({ ...none, previewPath: 'notiz.md' })).toBe(true)
    expect(isFullscreen({ ...none, newSessionShown: true })).toBe(true)
  })
})

describe('showsFeaturesAfterBack', () => {
  const none = { activeId: undefined, readingId: undefined, previewPath: undefined, newSessionShown: false }
  it('nur wenn nach dem Zurück nichts mehr den Hauptbereich füllt', () => {
    expect(showsFeaturesAfterBack(none)).toBe(true)
    expect(showsFeaturesAfterBack({ ...none, activeId: 'a' })).toBe(false)
    expect(showsFeaturesAfterBack({ ...none, readingId: 'a' })).toBe(false)
    expect(showsFeaturesAfterBack({ ...none, previewPath: 'notiz.md' })).toBe(false)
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
  const state = { activeId: undefined, newSessionShown: true, newSession: { inTerminal: true } }
  it('nur die neue Session im Vollbild, die im Terminal fragt, solange sie nicht scheiterte', () => {
    expect(startsInTerminal(state)).toBe(true)
    expect(startsInTerminal({ ...state, activeId: 'a' })).toBe(false)
    expect(startsInTerminal({ ...state, newSessionShown: false })).toBe(false)
    expect(startsInTerminal({ ...state, newSession: {} })).toBe(false)
    expect(startsInTerminal({ ...state, newSession: undefined })).toBe(false)
    expect(startsInTerminal({ ...state, newSession: { inTerminal: true, failure: { text: 'x' } } })).toBe(false)
  })
})

describe('contextSessionIds', () => {
  const base = { activeId: 'a', readingId: undefined, secondId: 'b', split: true, primaryHasKeys: true }
  it('ungeteilt nennt die Leiste nur die erste Hälfte', () => {
    expect(contextSessionIds({ ...base, split: false, secondId: undefined })).toEqual({ active: 'a', other: undefined })
    expect(contextSessionIds({ ...base, activeId: undefined, readingId: 'r', split: false })).toEqual({ active: 'r', other: undefined })
  })

  it('geteilt: aktiv ist die Hälfte mit der Tastatur, die andere daneben', () => {
    expect(contextSessionIds(base)).toEqual({ active: 'a', other: 'b' })
    expect(contextSessionIds({ ...base, primaryHasKeys: false })).toEqual({ active: 'b', other: 'a' })
    expect(contextSessionIds({ ...base, activeId: undefined, readingId: 'r', primaryHasKeys: false }))
      .toEqual({ active: 'b', other: 'r' })
  })

  it('zeigt die erste Hälfte eine Datei, hat sie keine Session', () => {
    expect(contextSessionIds({ ...base, activeId: undefined })).toEqual({ active: undefined, other: 'b' })
  })
})

describe('backTarget', () => {
  it('zurück ins Board, in die Features oder ins Raster', () => {
    expect(backTarget('board', { title: 'Alpha' })).toEqual({ label: 'Board Alpha', title: 'Zurück zum Board Alpha' })
    expect(backTarget('board', undefined)).toEqual({ label: 'Sessions', title: 'Zurück zu den Sessions' })
    expect(backTarget('features', undefined)).toEqual({ label: 'Features', title: 'Zurück zu den Features' })
    expect(backTarget(undefined, { title: 'Alpha' })).toEqual({ label: 'Sessions', title: 'Zurück zu den Sessions' })
  })
})

describe('fileSessionContext', () => {
  it('nennt eine Datei, bei mehreren ihre Zahl', () => {
    expect(fileSessionContext(['src/a.ts'])).toMatch(/^Mit der Datei src\/a\.ts\./)
    expect(fileSessionContext(['a', 'b', 'c'])).toMatch(/^Mit 3 Dateien\./)
  })
})

describe('showsBgHint', () => {
  it('nur, wenn eine Session in einem Terminal läuft, nicht in einem anderen Programm', () => {
    expect(showsBgHint(undefined)).toBe(false)
    expect(showsBgHint([session({ location: 'background' })])).toBe(false)
    expect(showsBgHint([session({ location: 'terminal', hostApp: 'vscode' })])).toBe(false)
    expect(showsBgHint([session({ location: 'background' }), session({ location: 'terminal' })])).toBe(true)
  })
})

describe('closesDrawerOn', () => {
  const state = { drawerVisible: true, searchOpen: false, pickerOpen: false, modalOpen: () => false }
  const esc = { key: 'Escape', defaultPrevented: false }
  it('Esc schließt die offene Seitenleiste', () => {
    expect(closesDrawerOn(esc, state)).toBe(true)
  })

  it('nicht ohne Seitenleiste, mit anderer Taste oder wenn Esc schon behandelt ist', () => {
    const modalOpen = vi.fn(() => false)
    expect(closesDrawerOn(esc, { ...state, drawerVisible: false, modalOpen })).toBe(false)
    expect(closesDrawerOn({ key: 'a', defaultPrevented: false }, { ...state, modalOpen })).toBe(false)
    expect(closesDrawerOn({ ...esc, defaultPrevented: true }, { ...state, modalOpen })).toBe(false)
    // Der Blick nach einem offenen Dialog kostet; er geschieht erst, wenn er zählt.
    expect(modalOpen).not.toHaveBeenCalled()
  })

  it('Dialog, Suche oder Auswahl nehmen Esc selbst', () => {
    expect(closesDrawerOn(esc, { ...state, modalOpen: () => true })).toBe(false)
    expect(closesDrawerOn(esc, { ...state, searchOpen: true })).toBe(false)
    expect(closesDrawerOn(esc, { ...state, pickerOpen: true })).toBe(false)
  })
})
