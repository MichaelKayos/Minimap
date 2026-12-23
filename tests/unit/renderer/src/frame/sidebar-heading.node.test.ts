import { registeredArea } from '@tests/unit/renderer/src/frame/registered-area'
import { describe, expect, it } from 'vitest'
import {
  headingActionAttrs,
  headingLink,
  headingLinkAttrs,
  type HeadingPopups,
  type HeadingView
} from '@src/renderer/src/frame/sidebar-heading'

const at = (kind: string, more: Partial<HeadingView> = {}): HeadingView => ({ kind, sessionOpen: false, ...more })

describe('Kopfzeile der Seitenleiste: Name als Weg zur Übersicht (app-rahmen/66, Entscheidung 12)', () => {
  it.each(['workspace', 'explorer'] as const)('„%s“ hat keine Übersicht dort: Der Name bleibt Text', (area) => {
    expect(headingLink(area, at('grid'))).toBeUndefined()
    expect(headingLink(area, at('open', { sessionOpen: true }))).toBeUndefined()
  })

  it('Sessions: im Raster aktuell, mit offener Session der Pfeil zurück', () => {
    expect(headingLink('sessions', at('grid'))).toEqual({ current: true, back: false })
    expect(headingLink('sessions', at('open', { sessionOpen: true }))).toEqual({ current: false, back: true })
    expect(headingLink('sessions', at('detail', { sessionOpen: true }))).toEqual({ current: false, back: true })
    expect(headingLink('sessions', at('starting', { sessionOpen: true }))).toEqual({ current: false, back: true })
    // Eine Anordnung nur mit Dateien zeigt keine Session.
    expect(headingLink('sessions', at('open'))).toEqual({ current: false, back: false })
    expect(headingLink('sessions', at('worktree'))).toEqual({ current: false, back: false })
  })

  it('Feature Backlog: die Liste ist die Übersicht, Board und Epic sind ein offener Eintrag', () => {
    expect(headingLink('features', at('features'))).toEqual({ current: true, back: false })
    expect(headingLink('features', at('features', { epic: 'e1' }))).toEqual({ current: false, back: true })
    expect(headingLink('features', at('board'))).toEqual({ current: false, back: true })
    expect(headingLink('features', at('review'))).toEqual({ current: false, back: true })
    expect(headingLink('features', at('grid'))).toEqual({ current: false, back: false })
  })

  it('Inbox: Liste und Nachricht auf einer Seite, nie ein Pfeil', () => {
    expect(headingLink('inbox', at('inbox'))).toEqual({ current: true, back: false })
    expect(headingLink('inbox', at('grid'))).toEqual({ current: false, back: false })
  })

  it('Workflows: die Bibliothek ist die Übersicht, Lauf, gewählter und neuer Workflow ein offener Eintrag', () => {
    expect(headingLink('workflows', at('workflows'))).toEqual({ current: true, back: false })
    expect(headingLink('workflows', at('workflows', { run: 'r1' }))).toEqual({ current: false, back: true })
    expect(headingLink('workflows', at('workflows', { definition: 'd.json' }))).toEqual({ current: false, back: true })
    expect(headingLink('workflows', at('workflows', { create: true }))).toEqual({ current: false, back: true })
    expect(headingLink('workflows', at('inbox'))).toEqual({ current: false, back: false })
  })

  it('Studio: aktuell auf seiner Seite, ohne Pfeil (Spec, Offen)', () => {
    expect(headingLink(registeredArea('studio').id, at('studio'))).toEqual({ current: true, back: false })
    expect(headingLink(registeredArea('studio').id, at('grid'))).toEqual({ current: false, back: false })
  })
})

describe('Kopfzeile der Seitenleiste: was Name und Knöpfe binden', () => {
  it('der Name als Knopf: „Zurück zu …“ nur mit offenem Eintrag, aria-current nur auf der Übersicht', () => {
    expect(headingLinkAttrs({ current: false, back: true }, 'Zurück zu Sessions')).toEqual({
      class: { back: true },
      'aria-current': undefined,
      'aria-label': 'Zurück zu Sessions',
      title: 'Zurück zu Sessions'
    })
    expect(headingLinkAttrs({ current: true, back: false }, 'Zurück zu Sessions')).toEqual({
      class: { back: false },
      'aria-current': 'page',
      'aria-label': undefined,
      title: undefined
    })
  })

  const closed: HeadingPopups = { switcherOpen: false, switcherId: 'umschalter', menu: { open: false, id: 'menu-1' } }

  it('das Plus des Umschalters hängt ihn an und meldet, ob er offen ist', () => {
    const plus = { popup: 'dialog', switcher: true } as const
    expect(headingActionAttrs(plus, closed)).toEqual({
      'data-workspace-side': true,
      'aria-haspopup': 'dialog',
      'aria-expanded': false,
      'aria-controls': 'umschalter'
    })
    expect(headingActionAttrs(plus, { ...closed, switcherOpen: true })['aria-expanded']).toBe(true)
  })

  it('ein Menü-Plus meldet sein Menü nur, solange es offen ist; andere Knöpfe kein Popup', () => {
    const plus = { popup: 'menu' } as const
    expect(headingActionAttrs(plus, closed)).toMatchObject({ 'aria-expanded': false, 'aria-controls': undefined })
    const open = { ...closed, menu: { open: true, id: 'menu-1' } }
    expect(headingActionAttrs(plus, open)).toEqual({
      'data-workspace-side': undefined,
      'aria-haspopup': 'menu',
      'aria-expanded': true,
      'aria-controls': 'menu-1'
    })
    expect(headingActionAttrs(plus, { ...closed, menu: undefined })['aria-expanded']).toBeUndefined()
    expect(headingActionAttrs({}, open)).toEqual({
      'data-workspace-side': undefined,
      'aria-haspopup': undefined,
      'aria-expanded': undefined,
      'aria-controls': undefined
    })
  })
})
