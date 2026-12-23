import { describe, expect, it } from 'vitest'
import { pluginPages, rendererPlugins } from '@src/renderer/src/plugins'
import { inboxRenderer } from '@src/renderer/src/plugins/inbox'

describe('Renderer-Teil der Inbox (erweiterungen/08)', () => {
  it('steht in der Liste, ihre Seite lädt erst beim Öffnen', () => {
    expect(Object.values(rendererPlugins)).toContain(inboxRenderer)
    const page = pluginPages.find(([kind]) => kind === 'inbox')?.[1]
    expect(page).toBe(inboxRenderer.pages.inbox)
    expect(page && 'load' in page).toBe(true)
  })

  it('trägt in die Behälter des Rahmens bei: Liste, Zahl, Suche, Statusleiste, stdio, Sessions, Profile', () => {
    expect(Object.keys(inboxRenderer.sidebarLists ?? {})).toEqual(['inbox'])
    expect(Object.keys(inboxRenderer.ribbonCount ?? {})).toEqual(['inbox'])
    expect(inboxRenderer.searchSources).toBeTypeOf('function')
    expect(inboxRenderer.followers).toBeTypeOf('function')
    expect(inboxRenderer.statusItems).toHaveLength(1)
    expect(inboxRenderer.stdioSettings).toHaveLength(1)
    expect(inboxRenderer.sessionOverviewItems).toHaveLength(1)
    expect(inboxRenderer.capabilities?.['agent-directory']?.profiles).toBeTypeOf('function')
    expect('commands' in inboxRenderer).toBe(false)
  })
})
