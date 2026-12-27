import { describe, expect, it } from 'vitest'
import { planGo, type GoState } from '@src/renderer/src/frame/go-commands'
import { isSimplePage, pageOf, pageResolves } from '@src/renderer/src/frame/pages'
import { areaOfPage, chooseArea, followedArea, hasOverview, type ShownPage } from '@src/renderer/src/frame/ribbon'
import { headingLink } from '@src/renderer/src/frame/sidebar-heading'
import { appMenuKeys } from '@src/shared/app-menu-commands'
import { RIBBON_AREAS } from '@src/shared/ribbon-areas'

/** Whiteboards als Ribbon-Bereich mit eigener Übersicht (whiteboards/02, Entscheidungen 1 und 11). */

const grid: ShownPage = { kind: 'grid', page: undefined, workflowView: undefined, fullscreen: false }
const state = (more: Partial<GoState> = {}): GoState => ({
  covered: false,
  hasLayout: false,
  multiplePanes: false,
  sessions: [],
  currentId: undefined,
  canOpen: () => true,
  ...more
})
const at = (kind: string) => ({ kind, sessionOpen: false })

describe('Whiteboards im Ribbon (whiteboards/02)', () => {
  it('steht zwischen Workflows und Dateien, wie im Clickdummy', () => {
    const index = RIBBON_AREAS.indexOf('whiteboards')
    expect(RIBBON_AREAS[index - 1]).toBe('workflows')
    expect(RIBBON_AREAS[index + 1]).toBe('explorer')
  })

  it('hat eine Übersichtsseite ohne Angaben, die Zurück und Vor immer zeigen', () => {
    expect(hasOverview('whiteboards')).toBe(true)
    expect(isSimplePage('whiteboards')).toBe(true)
    expect(pageOf({ kind: 'whiteboards' })).toBe('whiteboards')
    expect(
      pageResolves(
        { kind: 'whiteboards' },
        {
          featureExists: () => false,
          epicExists: () => false,
          ticketExists: () => false,
          sessionExists: () => false
        }
      )
    ).toBe(true)
  })

  it('die Übersicht gehört zum Bereich Whiteboards; der gewählte Bereich folgt ihr', () => {
    expect(areaOfPage({ ...grid, kind: 'whiteboards', page: 'whiteboards' })).toBe('whiteboards')
    expect(followedArea('workspace', 'whiteboards')).toBe('whiteboards')
    expect(followedArea('whiteboards', 'workspace')).toBe('workspace')
  })

  it('ein Klick im Ribbon zeigt Bereich und Übersicht; der gewählte klappt die Seitenleiste', () => {
    expect(chooseArea('whiteboards', 'workspace')).toEqual({ do: 'show', area: 'whiteboards', overview: true })
    expect(chooseArea('whiteboards', 'whiteboards')).toEqual({ do: 'toggle' })
    expect(chooseArea('whiteboards', 'whiteboards', true)).toEqual({
      do: 'show',
      area: 'whiteboards',
      overview: true
    })
  })

  it('„Gehe zu › Whiteboards“ zeigt dieselbe Übersicht und die Seitenleiste, ohne Kürzel', () => {
    expect(planGo('whiteboards', state())).toEqual({ do: 'area', area: 'whiteboards', overview: true, focus: true })
    expect(planGo('whiteboards', state({ covered: true }))).toEqual({ do: 'nothing' })
    expect(appMenuKeys('win32', 'go-whiteboards')).toBe('')
    expect(appMenuKeys('darwin', 'go-whiteboards')).toBe('')
  })

  it('der Name in der Kopfzeile ist aktuell, solange die Übersicht steht', () => {
    expect(headingLink('whiteboards', at('whiteboards'))).toEqual({ current: true, back: false })
    expect(headingLink('whiteboards', at('grid'))).toEqual({ current: false, back: false })
  })

  it('aus Editor, Gruppe oder Vorlagen führt der Name zurück zu „Alle Whiteboards“ (whiteboards/08)', () => {
    const inside = { ...at('whiteboards'), itemOpen: true }
    expect(headingLink('whiteboards', inside)).toEqual({ current: false, back: true })
    expect(headingLink('whiteboards', { ...at('grid'), itemOpen: true })).toEqual({ current: false, back: false })
  })
})
