import { describe, expect, it } from 'vitest'
import { rendererPlugins } from '@src/renderer/src/plugins'
import { slotsByPlugin, slotsOf } from '@src/renderer/src/plugins/define'
import { worktreesRenderer } from '@src/renderer/src/plugins/worktrees'

describe('Renderer-Teil der Worktrees (erweiterungen/08)', () => {
  it('steht in der Liste, ohne eigene Seite und ohne Befehle des Fensters', () => {
    expect(Object.values(rendererPlugins)).toContain(worktreesRenderer)
    expect(worktreesRenderer.pages).toEqual({})
    expect('commands' in worktreesRenderer).toBe(false)
  })

  it('trägt in die Behälter des Rahmens bei: Suche, Rückfragen, Hinweise am Ticket, Ansicht', () => {
    // Liste und Zahl stehen seit M15, Ticket 74 in der Gruppe Worktrees unter Arbeitsstände, nicht im Ribbon.
    expect(worktreesRenderer.sidebarLists).toBeUndefined()
    expect(worktreesRenderer.ribbonCount).toBeUndefined()
    expect(worktreesRenderer.searchSources).toBeTypeOf('function')
    expect(worktreesRenderer.dialogs).toHaveLength(1)
    expect(worktreesRenderer.ticketHints).toHaveLength(1)
    expect(worktreesRenderer.capabilities?.['worktree-view']).toEqual({
      top: expect.anything(),
      below: expect.anything()
    })
  })

  it('ohne die Erweiterung sind Rückfragen, Hinweise und Ansicht leer', () => {
    const others = Object.values(rendererPlugins).filter((part) => part !== worktreesRenderer)
    const slots = slotsOf(others)
    expect(slots.dialogs).not.toContain(worktreesRenderer.dialogs?.[0])
    // Die übrigen Hinweise (das Studio, erweiterungen/36) bleiben.
    expect(slots.ticketHints).not.toContain(worktreesRenderer.ticketHints?.[0])
    expect(slotsByPlugin(others).some(({ capabilities }) => 'worktree-view' in capabilities)).toBe(false)
    expect(slots.sidebarLists.map(([area]) => area)).not.toContain('worktrees')
    const all = slotsByPlugin(Object.values(rendererPlugins))
    expect(all.find(({ id }) => id === 'worktrees')?.capabilities['worktree-view']).toBe(
      worktreesRenderer.capabilities?.['worktree-view']
    )
  })
})
