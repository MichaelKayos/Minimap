import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Session } from '../../../../../src/shared/session'
import { renderHtml } from './render.testutil'
import SessionSwitcher from '../../../../../src/renderer/src/components/SessionSwitcher.vue'

vi.mock('../../../../../src/renderer/src/app/api', () => ({ api: { host: { id: 'win32' } } }))

const session = (id: string, extra: Partial<Session> = {}): Session =>
  ({ id, title: `Titel ${id}`, status: 'running', location: 'background', ...extra }) as Session

/** Ohne Leerraum-Unterschiede: Vue fasst Leerraum im Text zusammen. */
const squeeze = (html: string): string => html.replace(/\s+/g, ' ')

describe('SessionSwitcher', () => {
  beforeEach(() => setActivePinia(createPinia()))

  const sessions = [
    session('a', { status: 'needs-you', lastMessage: 'Darf ich?' }),
    session('b', { status: 'free', model: 'claude-opus' }),
    session('c'),
    session('d', { status: undefined }),
    session('e', { archived: true }),
    session('f', { location: 'nowhere' }),
    session('g', { location: undefined })
  ]

  it('zeigt zwei Schnellziele ohne die aktive Session, mit Punkt, Name und Status', async () => {
    const html = squeeze(await renderHtml(SessionSwitcher, { sessions, activeId: 'a', otherHalfId: 'c' }))
    expect(html).toMatch(/^<nav class="switches" aria-label="[^"]+">/)
    expect(html).toContain('<button type="button" class="status-free button switch-shortcut" aria-label="Titel b · frei" title="Titel b · frei">')
    expect(html).toContain('<span class="dot marker" aria-hidden="true"> </span> <bdi class="truncate">Titel b</bdi> <span class="shortcut-status">frei</span>')
    expect(html).toContain('class="status-running button switch-shortcut" aria-label="Titel c · läuft · Nebenan geöffnet"')
    expect(html).not.toContain('aria-label="Titel a ·')
    expect(html).not.toContain('aria-label="Titel d ·')
  })

  it('zeigt am Knopf drei Fassungen der Zahl und die Liste verborgen', async () => {
    const html = squeeze(await renderHtml(SessionSwitcher, { sessions, activeId: 'b' }))
    expect(html).toMatch(/<button type="button" class="button switch-trigger" aria-label="[^"]+" title="Session wechseln" aria-controls="([^"]+)" aria-expanded="false" aria-haspopup="dialog">/)
    expect(html).toContain('<span>Sessions</span>')
    // Der erste Chip zeigt die wartende Session; erst ohne Chips zählt die Zahl sie.
    expect(html).toContain('<span class="wide count" aria-hidden="true"> 4</span>')
    expect(html).toContain('<span class="mid count" aria-hidden="true"> 4</span>')
    expect(html).toMatch(/<span class="narrow attention status-needs-you" aria-hidden="true"> <span class="dot marker"> <\/span> 1 braucht dich<\/span>/)
    expect(html).toMatch(/<div id="([^"]+)" class="switch-panel" role="dialog" aria-labelledby="\1-title" tabindex="-1" style="display:none;">/)
  })

  it('gruppiert die Liste nach Status in fester Reihenfolge', async () => {
    const html = squeeze(await renderHtml(SessionSwitcher, { sessions, activeId: 'a', otherHalfId: 'b' }))
    const groups = [...html.matchAll(/<section class="([^"]*)"> <h3> <span class="dot marker" aria-hidden="true"> <\/span> ([^<]+)<\/h3>/g)]
      .map(([, cls, label]) => `${cls}:${label!.trim()}`)
    expect(groups).toEqual(['status-needs-you switch-group:Braucht dich', 'status-free switch-group:Frei', 'status-running switch-group:Läuft', 'switch-group:Unbekannt'])
    expect(html).toContain('<button class="switch-row" type="button" data-session-id="a" aria-current="true"> <span class="row-label"> <bdi class="truncate">Titel a</bdi> <small class="row-detail">Darf ich?</small> </span> <span class="open-label">Aktuell</span> </button>')
    expect(html).toMatch(/<button class="switch-row" type="button" data-session-id="b"> <span class="row-label"> <bdi class="truncate">Titel b<\/bdi> <small class="row-detail">Hintergrund · claude-opus<\/small> <\/span> <span class="open-label">Nebenan geöffnet<\/span> <\/button>/)
    expect(html).toMatch(/data-session-id="d"> .*? <svg class="icon row-arrow" viewBox="0 0 16 16" aria-hidden="true"> <path d="m6 4 4 4-4 4"> <\/path> <\/svg> <\/button>/)
    expect(html).not.toContain('class="empty"')
  })

  it('sagt, wenn es keine Session gibt', async () => {
    const html = squeeze(await renderHtml(SessionSwitcher, { sessions: [] }))
    expect(html).not.toContain('switch-shortcut')
    expect(html).not.toContain('<section')
    expect(html).toMatch(/<p class="empty">[^<]+<\/p>/)
    expect(html).toContain('<span class="narrow count" aria-hidden="true"> 0</span>')
  })
})
