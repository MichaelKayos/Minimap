import { describe, expect, it } from 'vitest'
import { isSimplePage, pageOf, pageResolves, type PageFacts } from '@src/renderer/src/frame/pages'

/** Das Register der Seiten (technik/178). */

const facts: PageFacts = { featureExists: (id) => id === 'f', epicExists: (id) => id === 'e' }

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
})
