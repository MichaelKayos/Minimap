import type { Content } from '@src/renderer/src/frame/layout'
import { openView, session as buildSession } from '@tests/unit/builders'
import type { View } from '@src/renderer/src/frame/view-history'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Session } from '@src/shared/session'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useDragStore } from '@src/renderer/src/stores/drag'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import EnvironmentView from '@src/renderer/src/components/frame/EnvironmentView.vue'
import { renderHtml, sortClasses, squeeze } from '../render.testutil'
import { fakeApi } from '@tests/unit/api-module'
import { sid, sids } from '@tests/fakes/session-id'

vi.stubGlobal('window', { innerWidth: 1200, addEventListener() {}, removeEventListener() {} })
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
vi.stubGlobal(
  'IntersectionObserver',
  class {
    observe(): void {}
    disconnect(): void {}
  }
)

const environment = { name: 'projekt', path: 'C:/arbeit/projekt' }
const session = (id: string, extra: Partial<Session> = {}): Session =>
  buildSession({ id, title: `Titel ${id}`, status: 'running', location: 'background', ...extra })

const render = async (): Promise<string> => sortClasses(squeeze(await renderHtml(EnvironmentView, { environment })))

/** Session, Leseansicht oder Datei im Vollbild. */
const open = (base: Content): Extract<View, { kind: 'open' }> => openView(base)

describe('EnvironmentView', () => {
  beforeEach(() => {
    fakeApi().host = { id: 'win32' }
    setActivePinia(createPinia())
  })

  it('zeigt Seitenleiste, Raster beim Laden und Fußzeile; Knopf und Ordner trägt die Titelzeile', async () => {
    const html = await render()
    // Die frühere Kopfzeile ist in die Titelzeile gewandert (TitleBar.vue in App.vue, app-rahmen/28).
    expect(html).toMatch(/^<div class="environment" style="[^"]*--right-sidebar-width:\d+px;/)
    expect(html).toContain('<aside id="environment-explorer" class="explorer"')
    expect(html).toMatch(/<aside id="environment-right-sidebar"[^>]*style="display:none;"/)
    expect(html).not.toContain('<header class="app-header">')
    expect(html).not.toContain('sidebar-toggle')
    expect(html).not.toContain('sidebar-scrim')
    // Der Ordnerwechsel steht in der Titelzeile (app-rahmen/31); „Datei suchen“ oben im Explorer.
    expect(html).not.toContain('switch-folder')
    expect(html).toContain(
      '<header> <div class="search-row"> <button class="search-trigger" type="button" aria-label="Datei suchen"'
    )
    // Die Reiter stehen allein in ihrer Zeile; „Alle zuklappen“ steht in jedem Reiter neben dem Suchfeld.
    expect(html).toMatch(
      /<div class="panel-head"> <div class="switch" role="tablist"[^]*?<\/div> <\/div> <div id="sidebar-panel-explorer"/
    )
    expect(html.match(/<button class="collapse icon-button square" type="button"/g)).toHaveLength(2)
    // Über dem Session-Baum: Workspace, das Raster (gerade zu sehen), Features und Inbox.
    expect(html).toContain('data-workspace-side aria-label="Workspace wechseln"')
    expect(html).toContain('data-workspace-quick aria-label="Workspace-Menü öffnen"')
    expect(html).toContain(
      '<nav class="views" aria-label="Ansichten"> <div class="view-line"> <button type="button" class="view-row"> <span class="name truncate">Workspace</span>'
    )
    expect(html).toMatch(
      /<div class="view-line"> <button type="button" class="view-row" aria-current="page"> <span class="name truncate">Alle Sessions<\/span>.*?<\/button> <button type="button" class="add-session view-add"[^>]*aria-label="Neue Session mit Optionen …"[^>]*>.*?<\/button> <\/div> <div class="view-line"> <button type="button" class="view-row"> <span class="name truncate">Feature Backlog<\/span>.*?<\/button> <button type="button" class="add-feature view-add" aria-label="Neues Feature …"[^>]*>.*?<\/button> <\/div> <div class="view-line"> <button type="button" class="view-row"> <span class="name truncate">Inbox<\/span>.*?<\/button> <\/div> <\/nav>/
    )
    expect(html).toMatch(
      /<main class="workspace" aria-label="[^"]+"> <div class="content"> <div class="overview"> <div class="raster-top top"> <div class="overview-title"> <h1 tabindex="-1" class="page-title">Sessions<\/h1> <div class="list-buttons">/
    )
    expect(html).not.toContain('context-top')
    expect(html).not.toContain('features-button')
    expect(html).toMatch(/<button type="button" class="button" disabled> <svg[^>]*>.*?<\/svg> Beendet/)
    expect(html).not.toContain('class="counts"')
    expect(html).toContain(
      '<div class="raster"> <div class="new-card"> <button type="button" class="new-session" title="'
    )
    expect(html).toContain('aria-describedby="new-session-hint"> <span class="new-icon">')
    expect(html).not.toContain('quick-choices')
    expect(html).toContain('<div class="new-actions"> <button type="button" class="button new-options quiet"')
    expect(html).toMatch(
      /<span class="new-template template-split"> <button[^>]*class="arrow button labeled new-options quiet"[^>]*>\s*Vorlage wählen …/
    )
    expect(html).toContain('<span id="new-session-hint" class="visually-hidden">')
    expect(html).toMatch(/<\/div> <p class="loading-notice" role="status">.*?<\/p> <\/div> <\/div>/)
    // Ohne Anordnung keine Felder; das Terminal der neuen Session gibt es nur beim Start.
    expect(html).not.toContain('layout-area')
    expect(html).not.toContain('class="fullscreen')
    expect(html).toContain('</main> <div class="parking" inert> </div>')
    expect(html).toMatch(
      /<footer class="statusbar"> <svg[^>]*>.*?<\/svg> <span title="C:\/arbeit\/projekt">C:\/arbeit\/projekt<\/span> <span class="workspace-context"> <\/span> <\/footer> <\/div>$/
    )
    expect(html).not.toContain('operation-stack')
  })

  it('zeigt Zähler, Kacheln, Listen-Knöpfe und den Hinweis zu Terminals', async () => {
    useSessionsStore().sessions = [
      session('a', { status: 'needs-you' }),
      session('b', { location: 'terminal' }),
      session('c', { status: 'ended', location: 'nowhere' }),
      session('d', { archived: true })
    ]
    const html = await render()
    expect(html).toMatch(
      /<span id="count-filter-hint" class="visually-hidden">[^<]+<\/span> <ul class="counts" aria-label="[^"]+">/
    )
    expect(html).toMatch(
      /<li class="status-needs-you"> <button type="button" class="count-filter" aria-pressed="false" title="[^"]+" aria-describedby="count-filter-hint"> <span class="status-dot" aria-hidden="true"> <\/span> <span> <strong class="status-word">1<\/strong> braucht dich<\/span> <\/button> <\/li>/
    )
    expect(html).toMatch(
      /<li class="status-free"> <button type="button" class="count-filter" aria-pressed="false" disabled title="[^"]+" aria-describedby="count-filter-hint"> <span class="status-dot" aria-hidden="true"> <\/span> <span> <strong class="status-word">0<\/strong> frei<\/span>/
    )
    expect(html).not.toContain('show-all')
    expect(html).toMatch(/<button type="button" class="button"> <svg[^>]*>.*?<\/svg> Beendet \(1\)/)
    expect(html).toMatch(/<button type="button" class="button"> <svg[^>]*>.*?<\/svg> Archiv \(1\)/)
    expect(html.match(/<article class="[^"]*\btile\b/g)).toHaveLength(2)
    expect(html.slice(html.indexOf('<main'))).not.toContain('loading-notice')
    expect(html).toContain('<div class="parking" inert> <div class="pane preview terminal-surface" inert>')
    expect(html).not.toContain('empty-raster')
  })

  it('sagt den nächsten Schritt im leeren Raster und meldet einen Fehler beim Laden', async () => {
    const sessions = useSessionsStore()
    sessions.sessions = []
    expect(await render()).toMatch(
      /<div class="empty raster"> .*<div class="empty-raster"> <h2>Noch keine Sessions<\/h2> <p>[^<]+<code>\/bg<\/code>[^<]+<\/p> <\/div> <\/div>/
    )
    sessions.failure = { text: 'kaputt' } as never
    expect(await render()).toMatch(
      /<\/div> <div class="notice" role="alert">Die Sessions ließen sich nicht laden: kaputt <\/div> <\/div>/
    )
  })

  it('zeigt im Vollbild keine Leiste oben: zurück geht es über die Seitenleiste', async () => {
    useSessionsStore().sessions = [session('a')]
    const terminals = useTerminalsStore()
    void useViewStore().navigate({ type: 'restore', view: open({ kind: 'session', id: sid('a'), reading: false }) })
    terminals.openIds = sids('a')
    const html = await render()
    expect(html).toMatch(
      /<main class="workspace" aria-label="[^"]+"> <div class="content"> <div class="hidden overview">/
    )
    expect(html).not.toContain('context-top')
    expect(html).toContain('class="view-row" aria-current="page"> <span class="name truncate">Workspace</span>')
    expect(html).toMatch(
      /<div class="arrangement" role="group" aria-label="Workspace"> <div class="canvas" style="width:240px;height:160px;"> <section class="field" style="left:0px;top:0px;width:240px;height:160px;" id="workspace-pane-p1" data-pane="p1"> <div class="fullscreen" style=""> <header class="bar status-running"[^>]*>.*?<h1 class="title" title="Titel a">.*?<\/header> <div class="terminal-frame"> <div class="stage">/
    )
    expect(html).toContain('</main> <div class="parking" inert> <div class="pane terminal-surface">')
    expect(html).toContain('<span class="workspace-context" title="Aktuelle Anordnung">Aktuelle Anordnung</span>')
    // Ein Feld allein: kein ✕, kein Teiler, nicht hervorgehoben.
    expect(html).not.toContain('close-pane')
    expect(html).not.toContain('data-divider')
    expect(html).not.toContain('active-pane')
  })

  it('teilt den Hauptbereich: Felder mit Lage, aktivem Feld, Aufbau und Teiler', async () => {
    useSessionsStore().sessions = [session('a'), session('b', { location: 'terminal' })]
    const terminals = useTerminalsStore()
    const mainView = useViewStore()
    const a = { kind: 'session', id: sid('a'), reading: false } as const
    void mainView.navigate({ type: 'restore', view: open(a) })
    terminals.openIds = sids('a', 'b')
    const running = {
      steps: [{ key: 'connecting' as const, state: 'running' as const }],
      startedAt: 0,
      fresh: false,
      waking: false,
      typed: ''
    }
    terminals.builds.set(sid('a'), running)
    let html = await render()
    expect(html).toMatch(
      /<div class="fullscreen" style=""> <header class="bar status-running"[^>]*>.*?<\/header> <div class="terminal-frame"> <div class="stage"> <\/div> <div class="start-steps"/
    )

    void mainView.navigate({
      type: 'restore',
      view: openView(a, { side: 'right', content: { kind: 'session', id: sid('b'), reading: false } })
    })
    terminals.builds.set(sid('b'), running)
    html = await render()
    // Ohne gemessenen Platz (SSR) bekommt jedes Feld seine Mindestgröße von 240 × 160 px.
    expect(html).toMatch(
      /<section class="field" style="left:0px;top:0px;width:240px;height:160px;" id="workspace-pane-p1" data-pane="p1"> <div class="fullscreen" style=""> <header class="bar status-running"[^>]*>.*?<button type="button" class="button close-pane" data-closes-pane title="Feld schließen"/
    )
    expect(html).toMatch(
      /<section class="active field" style="left:240px;top:0px;width:240px;height:160px;" id="workspace-pane-p2" data-pane="p2"> <div class="current fullscreen" style=""> <header class="active-pane bar status-running"[^>]*>.*?<h1 class="title" title="Titel b">.*?<\/header> <div class="terminal-frame"> <div class="stage"> <\/div> <div class="start-steps"/
    )
    expect(html).toContain(
      '<div class="divider vertical" style="left:236px;top:0px;width:8px;height:160px;" data-divider=":0" role="separator"'
    )
    expect(html).toContain('aria-controls="workspace-pane-p1"')

    void mainView.navigate({
      type: 'restore',
      view: openView(a, { side: 'bottom', content: { kind: 'session', id: sid('b'), reading: true }, active: 'base' })
    })
    html = await render()
    expect(html).toContain(
      '<section class="active field" style="left:0px;top:0px;width:240px;height:160px;" id="workspace-pane-p1" data-pane="p1"> <div class="current fullscreen" style="">'
    )
    expect(html).toMatch(
      /<section class="field" style="left:0px;top:160px;width:240px;height:160px;" id="workspace-pane-p2" data-pane="p2"> <div class="reading">/
    )
    expect(html).toContain(
      '<div class="divider horizontal" style="left:0px;top:156px;width:240px;height:8px;" data-divider=":0" role="separator"'
    )
  })

  it('zeigt Leseansicht, Vorschau und darüber Dialog oder Auswahl', async () => {
    useSessionsStore().sessions = [session('a', { location: 'terminal' })]
    void useViewStore().navigate({ type: 'restore', view: open({ kind: 'session', id: sid('a'), reading: true }) })
    useDialogsStore().show({ kind: 'rename', sessionId: sid('a') })
    let html = await render()
    expect(html).not.toContain('class="fullscreen')
    expect(html).toContain('data-pane="p1"> <div class="reading">')
    expect(html).toContain('<dialog class="form-dialog modal-dialog rename-dialog"')

    setActivePinia(createPinia())
    useSessionsStore().sessions = [session('a')]
    void useViewStore().navigate({ type: 'restore', view: open({ kind: 'file', path: 'C:/arbeit/projekt/x.md' }) })
    useDragStore().openPicker()
    html = await render()
    expect(html).toContain('data-pane="p1"> <div class="file-preview">')
    expect(html).toContain('<div class="backdrop"')
  })

  it('stapelt Hinweise unten rechts', async () => {
    const notices = useNoticesStore()
    notices.showNotice('Erledigt', 'a\nb')
    notices.showStopped(sid('a'), 'Titel a', true)
    notices.pendingStops.set('b', { requestId: 1, title: 'Titel b', phase: 'stopping' })
    const html = await render()
    expect(html).toMatch(
      /<\/section> <section class="operation"> <strong>Titel b<\/strong> <p class="loading-notice" role="status">.*?<\/p> <\/section> <section class="operation" role="status">/
    )
    expect(html).toMatch(
      /<aside class="operation-stack" aria-label="[^"]+"> <section class="operation window-notice" role="status"> <p>Erledigt<\/p> <p class="notice-detail">a b<\/p> <button type="button" class="button quiet">[^<]+<\/button> <\/section> <section class="operation">.*?<section class="operation" role="status"> <strong>Titel a<\/strong> <p>[^<]+<\/p> <button type="button" class="button quiet undo-stop"> <svg/
    )
  })

  it('zeigt die gescheiterte Verknüpfung als Hinweis des Fensters und schließt sie nach Art, ohne andere', async () => {
    const notices = useNoticesStore()
    notices.showNotice('Erledigt')
    notices.show({ kind: 'link-failed', tone: 'error', text: 'Verknüpfung gescheitert', ttl: 0 })
    let html = await render()
    expect(html).toMatch(/<section class="operation window-notice" role="status"> <p>Verknüpfung gescheitert<\/p>/)
    expect(html).toContain('<p>Erledigt</p>')

    notices.closeKind('link-failed')
    html = await render()
    expect(html).not.toContain('Verknüpfung gescheitert')
    expect(html).toContain('<p>Erledigt</p>')
  })
})
