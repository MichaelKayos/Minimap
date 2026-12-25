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
    // Der Ordnerwechsel steht in der Titelzeile (app-rahmen/31); über dem Explorer kein Suchfeld (app-rahmen/63).
    expect(html).not.toContain('switch-folder')
    expect(html).not.toContain('search-trigger')
    // Das Ribbon links der Seitenleiste ersetzt Umschalter und Zeilen über dem Baum (app-rahmen/65).
    expect(html).toMatch(
      /^<div class="environment"[^>]*> <nav id="environment-ribbon" class="ribbon"[^>]*aria-label="Bereiche"[^>]*> <ul class="ribbon-areas"> <li[^>]*> <button [^>]*id="ribbon-workspace"/
    )
    // Die einzige tablist sind die Tabs über dem Hauptbereich (app-rahmen/92), auch mit nur einem Tab.
    expect(html.match(/role="tablist"/g)).toHaveLength(1)
    expect(html).toMatch(
      /<main class="workspace" aria-label="[^"]+"> <div class="tab-bar"[^>]*> <div class="tab-row" role="tablist" aria-label="Tabs"> <div role="tab" class="active loose tab"[^>]*aria-label="Sessions, loser Tab, Tab 1 von 1"/
    )
    expect(html).not.toContain('class="views"')
    // „Alle zuklappen“ steht in den Kopfzeilen von Dateien und Sessions (suche/07, app-rahmen/66).
    expect(html.match(/<button type="button" class="icon-button square" data-action="collapse"/g)).toHaveLength(2)
    expect(html).not.toContain('data-workspace-quick')
    expect(html).toMatch(
      /<main class="workspace" aria-label="[^"]+"> <div class="tab-bar".*?<\/div> <div id="main-tabpanel" class="content" role="tabpanel" aria-labelledby="main-tab-0"> <div class="overview"> <div class="raster-top top"> <div class="overview-title"> <h1 tabindex="-1" class="page-title">Sessions<\/h1> <div class="list-buttons">/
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
    expect(html).toContain('<div class="new-actions"> <button type="button" class="button new-options quiet small"')
    expect(html).toMatch(
      /<span class="new-template split-button template-split"> <button[^>]*class="arrow button labeled new-options quiet small split-arrow"[^>]*>\s*Mit Vorlage/
    )
    expect(html).toContain('<span id="new-session-hint" class="visually-hidden">')
    expect(html).toMatch(/<\/div> <p class="loading-notice" role="status">.*?<\/p> <\/div> <\/div>/)
    // Ohne Anordnung keine Felder; das Terminal der neuen Session gibt es nur beim Start.
    expect(html).not.toContain('layout-area')
    expect(html).not.toContain('class="fullscreen')
    expect(html).toContain('</main> <div class="parking" inert> </div>')
    expect(html).toMatch(
      /<footer class="statusbar"> <svg[^>]*>.*?<\/svg> <span class="path" title="C:\/arbeit\/projekt">C:\/arbeit\/projekt<\/span> <\/footer> <\/div>$/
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
    // `data-session` gehört den Karten im Fenster „Daneben“; die Terminalfläche trägt ihre Session
    // unter eigenem Namen, sonst trifft `[data-session="…"]` dort das Terminal statt der Karte.
    expect(html).toContain(
      '<div class="parking" inert> <div class="pane preview terminal-surface" inert data-terminal-session="a">'
    )
    expect(html).not.toContain('data-session=')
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
      /<main class="workspace" aria-label="[^"]+"> <div class="tab-bar".*?<\/div> <div id="main-tabpanel" class="content" role="tabpanel" aria-labelledby="main-tab-0"> <div class="hidden overview">/
    )
    expect(html).not.toContain('context-top')
    // Allein im losen Tab (app-rahmen/92) nimmt das Feld selbst den Fokus.
    // Felder gehören zu keinem Bereich: Das Ribbon behält den gewählten, ohne gemerkten Workspace.
    expect(html).toMatch(/<button [^>]*id="ribbon-workspace"[^>]*aria-current="true"/)
    expect(html).toMatch(
      /<div class="arrangement" role="group" aria-label="Workspace"> <div class="canvas" style="width:240px;height:160px;"> <section class="alone field" style="left:0px;top:0px;width:240px;height:160px;" tabindex="-1" id="workspace-pane-p1" data-pane="p1"> <div class="fullscreen" style=""> <header class="bar status-running"[^>]*>.*?<h1 class="title" title="Titel a">.*?<\/header> <div class="terminal-frame"> <div class="stage">/
    )
    // Unter dem Rahmen des Terminals die Fußzeile mit den Angaben der Session (sessions/65).
    expect(html).toMatch(
      /<div class="terminal-frame"> <div class="stage"> <\/div> <\/div> <footer class="session-footer" role="group" aria-label="Angaben zur Session">/
    )
    expect(html).toContain(
      '</main> <div class="parking" inert> <div class="pane terminal-surface" data-terminal-session="a">'
    )
    // Der aktive Workspace steht in der Kopfzeile der Seitenleiste, nicht mehr in der Statusleiste.
    expect(html).not.toContain('workspace-context')
    expect(html).toMatch(
      /<button type="button" class="workspace-trigger" data-workspace-side[^>]*aria-label="Workspace: Workspace, wechseln"[^>]*> <span class="workspace-current">Workspace<\/span>/
    )
    // Ein Feld allein: ✕ (es bleibt leer stehen), kein Teiler, nicht hervorgehoben.
    expect(html).toContain('close-pane')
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
      /<section class="field" style="left:0px;top:0px;width:240px;height:160px;" id="workspace-pane-p1" data-pane="p1"> <div class="fullscreen" style=""> <header class="bar status-running"[^>]*>.*?<button type="button" class="button close-pane quiet square" data-closes-pane title="Feld schließen"/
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
