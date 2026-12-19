import { describe, expect, it } from 'vitest'
import { rendererPlugins } from '@src/renderer/src/plugins'
import { slotsOf } from '@src/renderer/src/plugins/define'
import { worktreesRenderer } from '@src/renderer/src/plugins/worktrees'

describe('Renderer-Teil der Worktrees (erweiterungen/08)', () => {
  it('steht in der Liste, ohne eigene Seite und ohne Befehle des Fensters', () => {
    expect(rendererPlugins).toContain(worktreesRenderer)
    expect(worktreesRenderer.pages).toEqual({})
    expect(worktreesRenderer.commands).toEqual({})
  })

  it('trägt in die Behälter des Rahmens bei: Suche, Rückfragen, Hinweise am Ticket, Ansicht', () => {
    // Liste und Zahl stehen seit M15, Ticket 74 in der Gruppe Worktrees unter Arbeitsstände, nicht im Ribbon.
    expect(worktreesRenderer.sidebarLists).toBeUndefined()
    expect(worktreesRenderer.ribbonCount).toBeUndefined()
    expect(worktreesRenderer.searchSources).toBeTypeOf('function')
    expect(worktreesRenderer.dialogs).toHaveLength(1)
    expect(worktreesRenderer.ticketHints).toHaveLength(1)
    expect(worktreesRenderer.worktreeView).toEqual({ top: expect.anything(), below: expect.anything() })
  })

  it('ohne die Erweiterung sind Rückfragen, Hinweise und Ansicht leer', () => {
    const others = rendererPlugins.filter((part) => part !== worktreesRenderer)
    const slots = slotsOf(others)
    expect(slots.dialogs).toEqual([])
    expect(slots.ticketHints).toEqual([])
    expect(slots.worktreeView).toBeUndefined()
    expect(slots.sidebarLists.map(([area]) => area)).not.toContain('worktrees')
    expect(slotsOf(rendererPlugins).worktreeView).toBe(worktreesRenderer.worktreeView)
  })
})
