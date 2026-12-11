import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Session } from '@src/shared/session'
import type { Feature, Ticket } from '@src/shared/workflow/model'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { renderHtml, sortClasses, squeeze } from '../render.testutil'
import { fakeApi } from '@tests/unit/api-module'
import SessionTree from '@src/renderer/src/components/sessions/SessionTree.vue'
import { session as buildSession } from '@tests/unit/builders'
import { entryPath } from '@src/shared/brands'
import { sid, sids } from '@tests/fakes/session-id'

/** Tickets und Features kommen sonst aus dem Hauptprozess. */
const board = vi.hoisted(() => ({ tickets: [] as Partial<Ticket>[], features: [] as Partial<Feature>[] }))
vi.mock('@src/renderer/src/stores/workflow-state', async (importOriginal) => {
  const original = await importOriginal<typeof import('@src/renderer/src/stores/workflow-state')>()
  return { ...original, useWorkflowStateStore: () => board }
})

const NOW = Date.now()
const session = (id: string, extra: Partial<Session> = {}): Session =>
  buildSession({
    id,
    title: `Titel ${id}`,
    status: 'running',
    location: 'background',
    lastActivity: NOW,
    ...extra
  })

const render = async (props: Record<string, unknown> = {}): Promise<string> =>
  sortClasses(squeeze(await renderHtml(SessionTree, props)))

/** Die Attribute eines Elements, unabhängig von ihrer Reihenfolge. */
function attributesOf(html: string, marker: string): Record<string, string> {
  const at = html.indexOf(marker)
  expect(at, marker).toBeGreaterThanOrEqual(0)
  const start = html.lastIndexOf('<', at)
  const tag = html.slice(start, html.indexOf('>', at) + 1)
  return Object.fromEntries(
    [...tag.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].slice(1).map(([, name, value]) => [name!, value ?? ''])
  )
}

/** Das Element ab `marker` bis zu seinem Ende, bei `<li>` ohne geschachtelte `<li>`. */
function rowHtml(html: string, marker: string): string {
  const at = html.indexOf(marker)
  const start = html.lastIndexOf('<li', at)
  return html.slice(start, html.indexOf('</li>', at) + '</li>'.length)
}

describe('SessionTree', () => {
  beforeEach(() => {
    fakeApi().host = { id: 'win32' }
    board.tickets = []
    board.features = []
    setActivePinia(createPinia())
  })

  it('zeigt das Suchfeld mit Tastenkürzel und beim Laden keinen Baum', async () => {
    const html = await render()
    expect(html).toMatch(
      /^<div class="session-tree-panel"> <div class="tools"> <label class="search-field"> <svg class="line-icon" viewBox="0 0 20 20" aria-hidden="true"> <circle cx="8.5" cy="8.5" r="4.7"> <\/circle> <path d="m12 12 4 4"> <\/path> <\/svg>/
    )
    expect(attributesOf(html, 'type="search"')).toEqual({
      value: '',
      type: 'search',
      placeholder: 'Session suchen',
      'aria-label': 'Session suchen',
      'aria-controls': 'session-tree',
      'aria-keyshortcuts': 'Control+F',
      autocomplete: 'off',
      spellcheck: 'false'
    })
    expect(html).toContain(
      '<kbd class="key-hint" aria-hidden="true">Ctrl+F</kbd> </label> </div> <div class="scroller"> </div> </div>'
    )
    expect(html).not.toContain('role="tree"')
    expect(html).not.toContain('class="empty"')
  })

  it('nennt auf dem Mac das Kürzel mit Befehlstaste', async () => {
    fakeApi().host = { id: 'darwin' }
    const html = await render()
    expect(attributesOf(html, 'type="search"')['aria-keyshortcuts']).toBe('Meta+F')
  })

  it('zeigt ohne Sessions den Hinweis und den Knopf „Neue Session“', async () => {
    useSessionsStore().sessions = []
    const html = await render()
    expect(html).toMatch(
      /<div class="scroller"> <div class="empty"> <p>In diesem Ordner laufen keine Sessions\.<\/p> <button type="button" class="button quiet"> <svg[^>]*>.*?<\/svg> Neue Session<\/button> <\/div> <\/div> <\/div>$/
    )
  })

  it('zeigt einen Fehler beim Laden vor allem anderen', async () => {
    const store = useSessionsStore()
    store.sessions = []
    store.failure = { text: 'Kaputt.' } as never
    const html = await render()
    expect(html).toContain('<div class="scroller"> <div class="empty" role="alert"> <p>Kaputt.</p> </div> </div>')
    expect(html).not.toContain('Neue Session')
  })

  it('zeigt Ticket, Sessions, „Ohne Ticket“ und „n beendet“ als Baum', async () => {
    board.features = [{ id: 'baum', title: 'Baum' }]
    board.tickets = [
      { path: entryPath('issues/01.md'), feature: 'baum', number: '01', title: 'Ansicht prüfen', sessions: sids('a') }
    ]
    useSessionsStore().sessions = [
      session('a', { status: 'needs-you', waitingFor: 'permission prompt' }),
      session('b', { startedFrom: sid('a'), subagents: [{}, {}] as never }),
      session('c', { status: 'free' }),
      session('d', { status: 'ended', location: 'nowhere' })
    ]
    const html = await render({ currentId: 'c' })

    expect(html).toContain('<div class="scroller"> <ul id="session-tree" role="tree" aria-label="Sessions">')
    const keys = [...html.matchAll(/data-key="([^"]+)"/g)].map(([, key]) => key)
    expect(keys).toEqual(['t:issues/01.md', 's:a', 's:b', 'f:loose', 's:c', 'fold:f:loose'])

    // Ein Ticket allein im Feature: „Feature › Nr Titel“, mit Punkt, weil eine Session darunter dich braucht.
    expect(attributesOf(html, 'data-key="t:issues/01.md"')).toEqual({
      role: 'treeitem',
      class: 'kind-ticket row',
      tabindex: '-1',
      'aria-level': '1',
      'aria-setsize': '2',
      'aria-posinset': '1',
      'aria-expanded': 'true',
      'aria-label': 'Baum, Ticket 01 Ansicht prüfen, 1 braucht dich, 1 läuft',
      'data-key': 't:issues/01.md',
      style: '--depth:0;'
    })
    expect(rowHtml(html, 'data-key="t:issues/01.md"')).toMatch(
      /> <span class="chevron" aria-hidden="true"> <svg class="icon" viewBox="0 0 20 20"> <path d="m5 8 5 5 5-5"> <\/path> <\/svg> <\/span> <span class="title" title="Baum › 01 Ansicht prüfen · 1 braucht dich, 1 läuft">Baum › <span class="number">01<\/span> <span class="ticket-title">Ansicht prüfen<\/span> <\/span> <span class="dot group-dot status-dot status-needs-you" aria-hidden="true"> <\/span> <\/li>$/
    )

    // Eine Session: Status als Klasse, Wort und Grund im Namen, Titel ohne eigenen Tooltip.
    expect(attributesOf(html, 'data-key="s:a"')).toMatchObject({
      class: 'kind-session row status-needs-you',
      tabindex: '-1',
      'aria-level': '2',
      'aria-setsize': '1',
      'aria-posinset': '1',
      'aria-expanded': 'true',
      'aria-label': 'Titel a, braucht dich, wartet auf deine Erlaubnis',
      style: '--depth:1;'
    })
    expect(rowHtml(html, 'data-key="s:a"')).toMatch(
      /> <span class="chevron" aria-hidden="true"> <svg class="icon" viewBox="0 0 20 20"> <path d="m5 8 5 5 5-5"> <\/path> <\/svg> <\/span> <span class="title">Titel a<\/span> <span class="dot status-dot" aria-hidden="true"> <\/span> <\/li>$/
    )

    // Ohne Kinder: kein Pfeil, kein aria-expanded; Subagents im Namen.
    const child = attributesOf(html, 'data-key="s:b"')
    expect(child).toMatchObject({
      class: 'kind-session row status-running',
      'aria-level': '3',
      'aria-label': 'Titel b, läuft, 2 Subagents'
    })
    expect(child).not.toHaveProperty('aria-expanded')
    expect(rowHtml(html, 'data-key="s:b"')).toContain(
      '<span class="chevron" aria-hidden="true"> </span> <span class="title">Titel b</span> <span class="dot status-dot" aria-hidden="true"> </span> </li>'
    )

    // „Ohne Ticket“: Überschrift mit Tooltip, ohne Punkt.
    expect(attributesOf(html, 'data-key="f:loose"')).toMatchObject({
      class: 'kind-loose row',
      'aria-level': '1',
      'aria-posinset': '2',
      'aria-label': 'Ohne Ticket'
    })
    expect(rowHtml(html, 'data-key="f:loose"')).toContain(
      '<span class="title" title="Ohne Ticket">Ohne Ticket</span> </li>'
    )

    // Die aktuelle Session trägt den Tabindex und aria-current.
    expect(attributesOf(html, 'data-key="s:c"')).toMatchObject({
      class: 'current kind-session row status-free',
      tabindex: '0',
      'aria-current': 'true',
      'aria-level': '2'
    })

    // „n beendet“ ist zu.
    expect(attributesOf(html, 'data-key="fold:f:loose"')).toMatchObject({
      class: 'kind-fold row',
      tabindex: '-1',
      'aria-expanded': 'false',
      'aria-label': '1 beendete Session'
    })
    expect(rowHtml(html, 'data-key="fold:f:loose"')).toContain(
      '<path d="m8 5 5 5-5 5"> </path> </svg> </span> <span class="title">1 beendet</span> </li>'
    )

    expect(html).not.toContain('row-error')
    expect(html).not.toContain('role="tooltip"')
    expect(html).not.toContain('role="alert"')
    expect(html).toMatch(/<\/li> <\/ul> <\/div> <\/div>$/)
  })

  it('zeigt Sessions in einer anderen App unter „In anderer App“ nach „Ohne Ticket“', async () => {
    useSessionsStore().sessions = [
      session('app', { location: 'terminal', hostApp: 'desktop' }),
      session('c', { status: 'free' })
    ]
    const html = await render()
    const keys = [...html.matchAll(/data-key="([^"]+)"/g)].map(([, key]) => key)
    expect(keys).toEqual(['f:loose', 's:c', 'f:hosted', 's:app'])
    expect(attributesOf(html, 'data-key="f:hosted"')).toMatchObject({
      class: 'kind-hosted row',
      'aria-level': '1',
      'aria-posinset': '2',
      'aria-label': 'In anderer App, 1 läuft'
    })
    expect(rowHtml(html, 'data-key="f:hosted"')).toContain(
      '<span class="title" title="In anderer App · 1 läuft">In anderer App</span> <span class="dot group-dot status-dot status-running" aria-hidden="true"> </span> </li>'
    )
  })

  it('setzt ohne aktuelle Session den Tabindex auf die erste Zeile', async () => {
    useSessionsStore().sessions = [session('a'), session('b')]
    const html = await render()
    expect(attributesOf(html, 'data-key="f:loose"')['tabindex']).toBe('0')
    expect(attributesOf(html, 'data-key="s:a"')['tabindex']).toBe('-1')
    expect(html).not.toContain('aria-current')
  })

  it('zeigt mehrere Tickets eines Features unter der Überschrift des Features', async () => {
    board.features = [{ id: 'baum', title: 'Baum' }]
    board.tickets = [
      { path: entryPath('issues/02.md'), feature: 'baum', number: '02', title: 'Zwei', sessions: sids('b') },
      { path: entryPath('issues/01.md'), feature: 'baum', number: '01', title: 'Eins', sessions: sids('a') }
    ]
    useSessionsStore().sessions = [session('a'), session('b', { status: 'needs-you' })]
    const html = await render()
    const keys = [...html.matchAll(/data-key="([^"]+)"/g)].map(([, key]) => key)
    expect(keys).toEqual(['f:baum', 't:issues/01.md', 's:a', 't:issues/02.md', 's:b'])
    expect(attributesOf(html, 'data-key="f:baum"')).toMatchObject({
      class: 'kind-feature row',
      'aria-label': 'Baum, 1 braucht dich, 1 läuft'
    })
    expect(rowHtml(html, 'data-key="f:baum"')).toContain(
      '<span class="title" title="Baum · 1 braucht dich, 1 läuft">Baum</span> <span class="dot group-dot status-dot status-needs-you" aria-hidden="true"> </span> </li>'
    )
    expect(rowHtml(html, 'data-key="t:issues/01.md"')).toContain(
      '<span class="title" title="01 Eins · 1 läuft"> <span class="number">01</span> <span class="ticket-title">Eins</span> </span> <span class="dot group-dot status-dot status-running" aria-hidden="true"> </span> </li>'
    )
  })
})
