import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Session } from '../../../../../src/shared/session'
import { useSessionsStore } from '../../../../../src/renderer/src/stores/sessions'
import { useTerminalsStore } from '../../../../../src/renderer/src/stores/terminals'
import EnvironmentView from '../../../../../src/renderer/src/components/EnvironmentView.vue'
import { renderHtml } from './render.testutil'

const host = vi.hoisted(() => ({ id: 'win32' }))
vi.mock('../../../../../src/renderer/src/app/api', () => {
  /** Jede Funktion der API tut nichts; ohne DOM laufen ohnehin keine `onMounted`. */
  const noop = (): unknown => new Proxy(() => undefined, { get: (_target, key) => (key === 'then' ? undefined : noop()) })
  return { api: new Proxy({ host }, { get: (target, key) => (key in target ? target[key as 'host'] : noop()) }) }
})
vi.stubGlobal('window', { innerWidth: 1200, addEventListener() {}, removeEventListener() {} })
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
vi.stubGlobal('IntersectionObserver', class {
  observe(): void {}
  disconnect(): void {}
})

const environment = { name: 'projekt', path: 'C:/arbeit/projekt' }
const session = (id: string, extra: Partial<Session> = {}): Session =>
  ({ id, title: `Titel ${id}`, status: 'running', location: 'background', lastActivity: 0, ...extra }) as Session

/** Ohne Leerraum-Unterschiede: Vue fasst Leerraum im Text zusammen. */
const squeeze = (html: string): string => html.replace(/\s+/g, ' ')
/** Die Klassen eines Elements sortiert: Ihre Reihenfolge hängt davon ab, ob sie aus dem Template oder vom Aufrufer kommen. */
const sortClasses = (html: string): string =>
  html.replace(/class="([^"]*)"/g, (_match, names: string) => `class="${names.split(' ').filter(Boolean).sort().join(' ')}"`)
const render = async (): Promise<string> => sortClasses(squeeze(await renderHtml(EnvironmentView, { environment })))

describe('EnvironmentView', () => {
  beforeEach(() => {
    host.id = 'win32'
    setActivePinia(createPinia())
  })

  it('zeigt Kopf, Seitenleiste, Raster beim Laden und Fußzeile', async () => {
    const html = await render()
    expect(html).toMatch(/^<div class="environment" style="--sidebar-width:\d+px;--drawer-width:\d+px;"> <header class="app-header">/)
    expect(html).toContain('<button type="button" class="brand" title="')
    expect(html).not.toContain('environment-label')
    expect(html).toContain('<div class="inert-slot">')
    expect(html).toContain('<button type="button" class="button quiet sidebar-toggle" aria-label="')
    expect(html).toContain('aria-controls="environment-explorer" aria-expanded="false">')
    expect(html).not.toContain('sidebar-scrim')
    expect(html).toMatch(/<aside id="environment-explorer" class="explorer" aria-label="[^"]+" tabindex="-1">/)
    expect(html).toContain('class="button quiet switch-folder"')
    expect(html).toMatch(/<main class="workspace" aria-label="[^"]+"> <div class="content"> <div class="overview"> <div class="top"> <div class="overview-title"> <h1 tabindex="-1">Sessions<\/h1> <div class="list-buttons">/)
    expect(html).not.toContain('context-top')
    expect(html).toContain('<button type="button" class="button features-button" title="')
    expect(html).toMatch(/<button type="button" class="button" disabled> <svg[^>]*>.*?<\/svg> Beendet/)
    expect(html).not.toContain('class="counts"')
    expect(html).not.toContain('bg-hint')
    expect(html).toContain('<div class="raster"> <div class="new-card"> <button type="button" class="new-session" title="')
    expect(html).toContain('aria-describedby="new-session-hint"> <span class="new-icon">')
    expect(html).not.toContain('quick-choices')
    expect(html).toContain('<span class="new-options-split template-split"> <button type="button" class="button main new-options quiet"')
    expect(html).toContain('<span id="new-session-hint" class="visually-hidden">')
    expect(html).toMatch(/<\/div> <p class="loading-notice" role="status">.*?<\/p> <\/div> <\/div>/)
    expect(html).toMatch(/<div class="fullscreen hidden" style=""> <div class="terminal-frame"> <div class="stage"> <\/div> <\/div> <\/div>/)
    expect(html).toContain('<div class="parking" inert> </div> </div> </main>')
    expect(html).toMatch(/<footer class="statusbar"> <svg[^>]*>.*?<\/svg> <span title="C:\/arbeit\/projekt">C:\/arbeit\/projekt<\/span> <\/footer> <\/div>$/)
    expect(html).not.toContain('operation-stack')
  })

  it('zeigt außerhalb von Windows den Ordner im Kopf', async () => {
    host.id = 'linux'
    const html = await render()
    expect(html).toMatch(/<span class="environment-label" title="C:\/arbeit\/projekt"> <svg[^>]*>.*?<\/svg> <span>projekt<\/span> <\/span>/)
  })

  it('zeigt Zähler, Kacheln, Listen-Knöpfe und den Hinweis zu Terminals', async () => {
    useSessionsStore().sessions = [
      session('a', { status: 'needs-you' }),
      session('b', { location: 'terminal' }),
      session('c', { status: 'ended', location: 'nowhere' }),
      session('d', { archived: true })
    ]
    const html = await render()
    expect(html).toMatch(/<span id="count-filter-hint" class="visually-hidden">[^<]+<\/span> <ul class="counts" aria-label="[^"]+">/)
    expect(html).toMatch(/<li class="status-needs-you"> <button type="button" class="count-filter" aria-pressed="false" title="[^"]+" aria-describedby="count-filter-hint"> <span class="status-dot" aria-hidden="true"> <\/span> <span> <strong class="status-word">1<\/strong> braucht dich<\/span> <\/button> <\/li>/)
    expect(html).toMatch(/<li class="status-free"> <button type="button" class="count-filter" aria-pressed="false" disabled title="[^"]+" aria-describedby="count-filter-hint"> <span class="status-dot" aria-hidden="true"> <\/span> <span> <strong class="status-word">0<\/strong> frei<\/span>/)
    expect(html).not.toContain('show-all')
    expect(html).toMatch(/<p class="bg-hint">[^<]+<code>\/bg<\/code>[^<]+<\/p>/)
    expect(html).toMatch(/<button type="button" class="button"> <svg[^>]*>.*?<\/svg> Beendet \(1\)/)
    expect(html).toMatch(/<button type="button" class="button"> <svg[^>]*>.*?<\/svg> Archiv \(1\)/)
    expect(html.match(/<article class="[^"]*\btile\b/g)).toHaveLength(2)
    expect(html.slice(html.indexOf('<main'))).not.toContain('loading-notice')
    expect(html).toContain('<div class="parking" inert> <div class="pane preview" inert>')
    expect(html).not.toContain('empty-raster')
  })

  it('sagt den nächsten Schritt im leeren Raster und meldet einen Fehler beim Laden', async () => {
    const sessions = useSessionsStore()
    sessions.sessions = []
    expect(await render()).toMatch(/<\/div> <p class="empty-raster notice">[^<]+<\/p> <\/div>/)
    sessions.failure = { text: 'kaputt' } as never
    expect(await render()).toMatch(/<\/div> <div class="notice" role="alert">Die Sessions ließen sich nicht laden: kaputt <\/div> <\/div>/)
  })

  it('zeigt im Vollbild die Leiste oben mit Weg zurück und Session-Wechsel', async () => {
    useSessionsStore().sessions = [session('a')]
    const terminals = useTerminalsStore()
    terminals.activeId = 'a'
    terminals.openIds = ['a']
    const html = await render()
    expect(html).toMatch(/<main class="workspace" aria-label="[^"]+"> <div class="context-top"> <button type="button" class="back button quiet" title="[^"]+"> <svg[^>]*>.*?<\/svg> <span class="back-label">Sessions<\/span> <\/button> <nav class="switches"/)
    expect(html).toMatch(/<div class="content with-toolbar"> <div class="hidden overview">/)
    expect(html).toMatch(/<div class="fullscreen" style=""> <header class="bar status-running">.*?<h1 class="title" title="Titel a">.*?<\/header> <div class="terminal-frame"> <div class="stage"> <\/div> <\/div> <\/div> <div class="parking" inert> <div class="pane">/)
  })

  it('teilt den Hauptbereich: Hälften mit Lage, Anteil, aktiver Hälfte, Aufbau und Teiler', async () => {
    useSessionsStore().sessions = [session('a'), session('b', { location: 'terminal' })]
    const terminals = useTerminalsStore()
    terminals.activeId = 'a'
    terminals.openIds = ['a', 'b']
    const running = { steps: [{ key: 'connecting' as const, state: 'running' as const }], startedAt: 0, fresh: false, waking: false, typed: '' }
    terminals.builds.set('a', running)
    let html = await render()
    expect(html).toMatch(/<div class="fullscreen" style=""> <header class="bar status-running">.*?<\/header> <div class="terminal-frame"> <div class="stage"> <\/div> <div class="start-steps"/)

    terminals.splitView = { active: 'secondary', second: { side: 'right', content: { kind: 'session', id: 'b', reading: false } } }
    terminals.builds.set('b', running)
    html = await render()
    expect(html).toMatch(/<div class="at-left fullscreen half" style="--main-share:50%;"> <header class="bar status-running">/)
    expect(html).toMatch(/<div class="at-right current fullscreen half second-half" style="--main-share:50%;"> <header class="active-half bar status-running">.*?<h1 class="title" title="Titel b">.*?<\/header> <div class="terminal-frame"> <div class="stage"> <\/div> <div class="start-steps"/)
    expect(html).toContain('<div class="divider" style="--divider-position:50%;" role="separator"')

    terminals.splitView = { active: 'primary', second: { side: 'left', content: { kind: 'session', id: 'b', reading: true } } }
    html = await render()
    expect(html).toContain('<div class="at-right current fullscreen half" style="--main-share:50%;">')
    expect(html).toContain('<div class="at-left half reading" style="--main-share:50%;">')
    expect(html).not.toContain('second-half')
  })

  it('zeigt Leseansicht, Vorschau und darüber Dialog oder Auswahl', async () => {
    useSessionsStore().sessions = [session('a', { location: 'terminal' })]
    const terminals = useTerminalsStore()
    terminals.readingId = 'a'
    terminals.renameId = 'a'
    let html = await render()
    expect(html).toMatch(/<div class="fullscreen hidden" style="">/)
    expect(html).toContain('<div class="reading" style="">')
    expect(html).toContain('<dialog class="modal-dialog rename-dialog simple-dialog"')

    setActivePinia(createPinia())
    useSessionsStore().sessions = [session('a')]
    const preview = useTerminalsStore()
    preview.previewPath = 'C:/arbeit/projekt/x.md'
    preview.openPicker()
    html = await render()
    expect(html).toContain('<div class="context-top" inert>')
    expect(html).toContain('<div class="file-preview" style="">')
    expect(html).toContain('<div class="backdrop"')
  })

  it('stapelt Hinweise unten rechts', async () => {
    const terminals = useTerminalsStore()
    terminals.notice = { text: 'Erledigt', detail: 'a\nb' }
    terminals.stopNotice = { sessionId: 'a', title: 'Titel a', success: true }
    terminals.pendingStops.set('b', { requestId: 1, title: 'Titel b', phase: 'stopping' })
    const html = await render()
    expect(html).toMatch(/<\/section> <section class="operation"> <strong>Titel b<\/strong> <p class="loading-notice" role="status">.*?<\/p> <\/section> <section class="operation" role="status">/)
    expect(html).toMatch(/<aside class="operation-stack" aria-label="[^"]+"> <section class="operation window-notice" role="status"> <p>Erledigt<\/p> <p class="notice-detail">a b<\/p> <button type="button" class="button quiet">[^<]+<\/button> <\/section> <section class="operation">.*?<section class="operation" role="status"> <strong>Titel a<\/strong> <p>[^<]+<\/p> <button type="button" class="button quiet undo-stop"> <svg/)
  })
})
