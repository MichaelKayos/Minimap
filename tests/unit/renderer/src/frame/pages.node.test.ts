import { describe, expect, it } from 'vitest'
import {
  hasPageFilter,
  headingFocusKey,
  pageFilterTakesKey,
  isSimplePage,
  pageOf,
  pageResolves,
  type PageFacts
} from '@src/renderer/src/frame/pages'
import { advance, viewOf } from '@src/renderer/src/frame/main-view'
import { frameOf } from '../../../builders'
import { viewKey, type View } from '@src/renderer/src/frame/view-history'

/** Das Register der Seiten (user-interface/10). */

const facts: PageFacts = {
  featureExists: (id) => id === 'f',
  epicExists: (id) => id === 'e',
  ticketExists: (path) => path === 'f/01.md',
  sessionExists: (id) => id === 's'
}

describe('pages', () => {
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

  it('Zurück und Vor zeigen die Seite eines Releases nur, solange es die Datei gibt (releases/04)', () => {
    const list: View = { kind: 'features', releases: 'open' }
    const page: View = { ...list, release: '0.1.0.md' }
    expect(pageResolves(page, { ...facts, releaseExists: (name) => name === '0.1.0.md' })).toBe(true)
    expect(pageResolves(page, { ...facts, releaseExists: () => false })).toBe(false)
    expect(pageResolves(list, { ...facts, releaseExists: () => false })).toBe(true)
    expect(pageResolves(page, facts)).toBe(true)
  })

  it('kennt die Seite „Einstellungen“ als Seite ohne Angaben; Zurück und Vor zeigen sie immer (app-rahmen/65)', () => {
    expect(isSimplePage('settings')).toBe(true)
    expect(pageOf({ kind: 'settings' })).toBe('settings')
    expect(pageResolves({ kind: 'settings' }, facts)).toBe(true)
    expect(hasPageFilter('settings')).toBe(false)
  })

  it('ein Sprung zu einer Gruppe der Einstellungen ist kein Teil der Seite: Zurück und Vor kennen nur sie (app-rahmen/75)', () => {
    const frame = advance(frameOf([{ kind: 'loose', view: { kind: 'grid' } }]), { type: 'page', kind: 'settings' })
    expect(viewOf(frame)).toEqual({ kind: 'settings' })
    // Die Ansicht trägt keine Gruppe; der Verlauf merkt nur die Seite.
    expect(viewOf(advance(frame, { type: 'page', kind: 'settings' }))).toEqual(viewOf(frame))
    expect(viewKey(viewOf(frame))).toBe(viewKey({ kind: 'settings' }))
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

  it('kennt die Kosten als Seite mit Umfang; ein gelöschtes Feature oder Epic fällt aus dem Verlauf (kosten/06)', () => {
    expect(pageOf({ kind: 'costs' })).toBe('costs')
    expect(isSimplePage('costs')).toBe(false)
    expect(hasPageFilter('costs')).toBe(false)
    expect(pageResolves({ kind: 'costs' }, facts)).toBe(true)
    expect(pageResolves({ kind: 'costs', scope: { kind: 'feature', id: 'f' } }, facts)).toBe(true)
    expect(pageResolves({ kind: 'costs', scope: { kind: 'feature', id: 'weg' } }, facts)).toBe(false)
    expect(pageResolves({ kind: 'costs', scope: { kind: 'epic', id: 'weg' } }, facts)).toBe(false)
    expect(pageResolves({ kind: 'costs', scope: { kind: 'session', id: 'weg' } }, facts)).toBe(false)
    expect(pageResolves({ kind: 'costs', scope: { kind: 'session', id: 's' } }, facts)).toBe(true)
    expect(pageResolves({ kind: 'costs', scope: { kind: 'ticket', id: 'weg.md' } }, facts)).toBe(false)
    expect(pageResolves({ kind: 'costs', scope: { kind: 'ticket', id: 'f/01.md' } }, facts)).toBe(true)
    expect(pageResolves({ kind: 'costs', scope: { kind: 'without-ticket' } }, facts)).toBe(true)
  })

  it('der Weg zu den Kosten ist ein Eintrag im Verlauf, mit oder ohne Umfang (kosten/06)', () => {
    const frame = advance(frameOf([{ kind: 'loose', view: { kind: 'grid' } }]), { type: 'costs' })
    expect(viewOf(frame)).toEqual({ kind: 'costs' })
    const scoped = advance(frame, { type: 'costs', scope: { kind: 'feature', id: 'f' } })
    expect(viewOf(scoped)).toEqual({ kind: 'costs', scope: { kind: 'feature', id: 'f' } })
    expect(viewKey(viewOf(scoped))).not.toBe(viewKey(viewOf(frame)))
  })

  it('die Überschrift bekommt den Fokus bei Seiten ohne Angaben und bei jeder Kostenseite', () => {
    expect(headingFocusKey({ kind: 'archive' })).toBe('archive')
    expect(headingFocusKey({ kind: 'board', feature: 'f' })).toBeUndefined()
    expect(headingFocusKey({ kind: 'costs' })).not.toBe(
      headingFocusKey({ kind: 'costs', scope: { kind: 'without-ticket' } })
    )
  })
})
