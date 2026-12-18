import { describe, expect, it } from 'vitest'
import {
  hasPageFilter,
  pageFilterTakesKey,
  isSimplePage,
  pageOf,
  pageResolves,
  type PageFacts
} from '@src/renderer/src/frame/pages'
import { advance } from '@src/renderer/src/frame/main-view'
import { viewKey } from '@src/renderer/src/frame/view-history'

/** Das Register der Seiten (user-interface/10). */

const facts: PageFacts = { featureExists: (id) => id === 'f', epicExists: (id) => id === 'e' }

describe('pages', () => {
  it('öffnet das Dashboard als eigene Seite und erhält das Raster als eigenes Ziel', () => {
    expect(isSimplePage('dashboard')).toBe(true)
    const home = advance({ view: { kind: 'grid' }, paneCount: 0 }, { type: 'page', kind: 'dashboard' })
    expect(pageOf(home.view)).toBe('dashboard')
    expect(pageResolves(home.view, facts)).toBe(true)
    expect(advance(home, { type: 'grid' }).view).toEqual({ kind: 'grid' })
  })

  it('kennt die Seiten, nicht Raster, Anordnung und Start', () => {
    expect(pageOf({ kind: 'archive' })).toBe('archive')
    expect(pageOf({ kind: 'board' })).toBe('board')
    expect(pageOf({ kind: 'grid' })).toBeUndefined()
    expect(pageOf({ kind: 'open' })).toBeUndefined()
    expect(isSimplePage('ended')).toBe(true)
    expect(isSimplePage('features')).toBe(false)
    expect(isSimplePage(undefined)).toBe(false)
  })

  it('Zurück und Vor zeigen eine Seite nur, solange es Feature und Epic gibt', () => {
    expect(pageResolves({ kind: 'archive' }, facts)).toBe(true)
    expect(pageResolves({ kind: 'grid' }, facts)).toBe(true)
    expect(pageResolves({ kind: 'features' }, facts)).toBe(true)
    expect(pageResolves({ kind: 'features', epic: 'weg' }, facts)).toBe(false)
    expect(pageResolves({ kind: 'board', feature: 'f', epic: 'e' }, facts)).toBe(true)
    expect(pageResolves({ kind: 'board', feature: 'weg' }, facts)).toBe(false)
    expect(pageResolves({ kind: 'board' }, facts)).toBe(false)
  })

  it('kennt die Seite „Einstellungen“ als Seite ohne Angaben; Zurück und Vor zeigen sie immer (app-rahmen/65)', () => {
    expect(isSimplePage('settings')).toBe(true)
    expect(pageOf({ kind: 'settings' })).toBe('settings')
    expect(pageResolves({ kind: 'settings' }, facts)).toBe(true)
    expect(hasPageFilter('settings')).toBe(false)
  })

  it('ein Sprung zu einer Gruppe der Einstellungen ist kein Teil der Seite: Zurück und Vor kennen nur sie (app-rahmen/75)', () => {
    const frame = advance({ view: { kind: 'grid' }, paneCount: 0 }, { type: 'page', kind: 'settings' })
    expect(frame.view).toEqual({ kind: 'settings' })
    // Die Ansicht trägt keine Gruppe; der Verlauf merkt nur die Seite.
    expect(advance(frame, { type: 'page', kind: 'settings' }).view).toEqual(frame.view)
    expect(viewKey(frame.view)).toBe(viewKey({ kind: 'settings' }))
  })
})

describe('Seiten mit eigenem Filter (suche/07, Q13)', () => {
  it('Board, Feature Backlog und Inbox haben einen Filter, die anderen Seiten und das Raster nicht', () => {
    expect((['board', 'features', 'inbox'] as const).every(hasPageFilter)).toBe(true)
    expect(hasPageFilter('archive')).toBe(false)
    expect(hasPageFilter('ended')).toBe(false)
    expect(hasPageFilter(undefined)).toBe(false)
  })

  it('der Filter nimmt Strg+F nur, wenn er zu sehen ist und der Fokus nicht in der Seitenleiste liegt', () => {
    expect(pageFilterTakesKey({ page: 'board', filterShown: true, inSidebar: false })).toBe(true)
    expect(pageFilterTakesKey({ page: 'board', filterShown: false, inSidebar: false })).toBe(false)
    expect(pageFilterTakesKey({ page: 'inbox', filterShown: true, inSidebar: true })).toBe(false)
    expect(pageFilterTakesKey({ page: 'archive', filterShown: true, inSidebar: false })).toBe(false)
    expect(pageFilterTakesKey({ page: undefined, filterShown: true, inSidebar: false })).toBe(false)
    // Feature Backlog und Inbox wie das Board; ohne geladenen Filter öffnet sich die Suche.
    expect(pageFilterTakesKey({ page: 'features', filterShown: true, inSidebar: false })).toBe(true)
    expect(pageFilterTakesKey({ page: 'inbox', filterShown: true, inSidebar: false })).toBe(true)
    expect(pageFilterTakesKey({ page: 'inbox', filterShown: false, inSidebar: false })).toBe(false)
  })
})
