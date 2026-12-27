import { describe, expect, it } from 'vitest'
import {
  revealAction,
  ribbonToggleAction,
  sidebarStyleVars,
  sidebarToggleAction
} from '@src/renderer/src/frame/sidebar-drawer'
import { drawerWidth } from '@src/renderer/src/frame/sidebar-width'

const wide = { narrow: false, collapsed: false, visible: false }
const folded = { ...wide, collapsed: true }
const narrow = { narrow: true, collapsed: false, visible: false }
const drawerOpen = { ...narrow, visible: true }

describe('Knopf der Seitenleiste (app-rahmen/28, 31, 51)', () => {
  it('im breiten Fenster klappt er die Spalte ein und aus', () => {
    expect(sidebarToggleAction(wide, false)).toBe('collapse')
    expect(sidebarToggleAction(folded, false)).toBe('expand')
  })

  it('im schmalen Fenster öffnet und schließt er die Schublade', () => {
    expect(sidebarToggleAction(narrow, false)).toBe('open')
    expect(sidebarToggleAction(drawerOpen, false)).toBe('close')
  })

  it('aus dem Fokusmodus eines Dokuments bei stehender Spalte nur der Fokus in den Baum', () => {
    expect(sidebarToggleAction(wide, true)).toBe('focus-panel')
    expect(sidebarToggleAction(folded, true)).toBe('expand')
    expect(sidebarToggleAction(narrow, true)).toBe('open')
  })
})

describe('Ribbon auf dem gewählten Bereich (app-rahmen/68)', () => {
  it('klappt im breiten Fenster, schließt oder öffnet im schmalen', () => {
    expect(ribbonToggleAction(wide)).toBe('collapse')
    expect(ribbonToggleAction(folded)).toBe('expand')
    expect(ribbonToggleAction(narrow)).toBe('open')
    expect(ribbonToggleAction(drawerOpen)).toBe('close')
  })
})

describe('Seitenleiste zeigen', () => {
  it('öffnet im schmalen Fenster die geschlossene Schublade, auf Wunsch eines Auslösers auch die offene', () => {
    expect(revealAction(narrow, false, false)).toBe('open')
    expect(revealAction(drawerOpen, true, false)).toBe('open')
    expect(revealAction(drawerOpen, false, false)).toBeUndefined()
  })

  it('klappt im breiten Fenster nur eine verborgene Spalte aus', () => {
    expect(revealAction(wide, true, true)).toBe('expand')
    expect(revealAction(wide, false, false)).toBeUndefined()
  })
})

describe('Breiten als CSS-Variablen', () => {
  it('nennt Spalten, Ribbon und die Schublade bis vor den Rand', () => {
    const vars = sidebarStyleVars({ shown: 280, rightShown: 320, width: 400, windowWidth: 420 })
    expect(vars).toMatchObject({ '--sidebar-width': '280px', '--right-sidebar-width': '320px' })
    expect(vars['--drawer-width']).toBe(`${drawerWidth(400, 420)}px`)
    expect(vars['--ribbon-width']).toMatch(/^\d+px$/)
    expect(vars['--ribbon-open-width']).toMatch(/^\d+px$/)
  })
})
