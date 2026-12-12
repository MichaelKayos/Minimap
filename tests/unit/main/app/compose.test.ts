/**
 * Der Zusammenbau ohne Electron (technik/123), ohne `vi.mock` (technik/168): Alle
 * Teile kommen als `AppParts` und Hülle herein. Fenster, Menüs, Aufzeichnung und PTY sind hier
 * ersetzt und zählen nur in der Reihenfolge des Starts mit; App-Daten, Sprache,
 * Sessions und Routen sind die echten.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { compose } from '@src/main/app/compose'
import { createFakeWebContents } from '@tests/unit/fake-window'
import { fakeShell, host, parts, processListeners, run, settle, started, useComposeFolder } from './compose-fakes'
import type { PtyPort } from '@src/main/ports/pty'

useComposeFolder()

describe('compose', () => {
  it('startet in fester Reihenfolge: erst die Instanz, dann Ordner und Ereignisse, nach „bereit“ Rechte, Routen, Menü und Fenster', async () => {
    const { shell } = fakeShell()

    const composed = compose(parts(), shell)
    await settle()

    expect(started.order).toEqual([
      'hülle.einzigeInstanz',
      'hülle.angaben',
      'fenster.anlegen',
      // Vor „bereit“ (technik/183).
      'absturzberichte',
      'hülle.dunkel',
      'hülle.on:web-contents-created',
      // Der Schutz jeder Seite, vor dem ersten Fenster (technik/182).
      'hülle.on:web-contents-created',
      'hülle.on:web-contents-created',
      'hülle.on:before-quit',
      'hülle.on:will-quit',
      'hülle.on:query-session-end',
      'hülle.on:session-end',
      'hülle.on:second-instance',
      'hülle.on:window-all-closed',
      'hülle.bereit',
      'hülle.rechte',
      'hülle.schema:minimap-preview',
      'sprache',
      'menü',
      'fenster.start',
      // Nach dem ersten Fenster: Es lädt, während `claude` antwortet.
      'claude.prüfen',
      'hülle.on:activate'
    ])
    composed.dispose()
  })

  it('baut alles wieder ab: Danach ist kein Handler, kein Ereignis und kein Recht mehr angemeldet', async () => {
    const before = processListeners()
    const { shell, registered } = fakeShell()

    const composed = compose(parts(), shell)
    await settle()
    expect(registered().ipc).toBeGreaterThan(0)
    expect(registered().events).toHaveLength(8)
    expect(registered().permissions).toBe(1)
    expect(registered().schemes).toEqual(['minimap-preview'])
    expect(registered().menus).toBe(1)
    expect(processListeners()).toBe(before + 2)

    composed.dispose()
    composed.dispose()

    // Auch das Menü ist abgemeldet.
    expect(registered()).toEqual({ ipc: 0, events: [], permissions: 0, schemes: [], menus: 0 })
    expect(processListeners()).toBe(before)
  })

  it('hängt die Bereiche der Fenster an den Abbau: Fehler im Bereich landen im Protokoll, danach hört niemand mehr auf neue Seiten (technik/156)', async () => {
    const { shell, emit, registered } = fakeShell()
    const printed = vi.spyOn(console, 'error').mockImplementation(() => {})
    const composed = compose(parts(), shell)
    await settle()
    expect(registered().events).toContain('web-contents-created')

    // Eine Seite entsteht; was an ihrem Bereich hängt, endet mit ihr, auch wenn es scheitert.
    const page = createFakeWebContents()
    emit('web-contents-created', {}, page)
    host.scopeOf!(page).own({
      dispose: () => {
        throw new Error('Bereich kaputt')
      }
    })
    page.emit('destroyed')

    const lines = readFileSync(join(run.folder, 'logs', 'main.log'), 'utf8')
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as Record<string, unknown>)
    expect(lines).toContainEqual(
      expect.objectContaining({ operation: 'Fenster-Bereich beenden', message: 'Bereich kaputt' })
    )

    const later = createFakeWebContents()
    const held = { dispose: vi.fn() }
    host.scopeOf!(later).own(held)
    composed.dispose()
    expect(registered().events).not.toContain('web-contents-created')
    expect(held.dispose).toHaveBeenCalledOnce()
    printed.mockRestore()
  })

  it('wärmt den PTY-Port nach „bereit“ vor und beendet ihn mit dem Abbau genau einmal (technik/148)', async () => {
    const { shell } = fakeShell()
    const given = parts('win32')

    const composed = compose(given, shell)
    await settle()
    const [pty] = given.pty.mock.results.map((result) => result.value as PtyPort)
    expect(pty!.warmUp).toHaveBeenCalledOnce()

    composed.dispose()
    composed.dispose()

    // Dass der Helfer danach nicht neu startet, prüft der Adapter (`win32/pty.test.ts`).
    expect(pty!.shutdown).toHaveBeenCalledOnce()
  })

  it('gibt nach dem Beenden jede Ressource frei, die own() bekommen hat: erst die Bereiche der Fenster, dann den PTY-Port (technik/163)', async () => {
    const before = processListeners()
    const { shell, spy, emit, registered } = fakeShell()
    compose(parts('win32'), shell)
    await settle()
    // Ein Terminal im Bereich eines Fensters, das beim Beenden noch lebt.
    const page = createFakeWebContents()
    emit('web-contents-created', {}, page)
    host.scopeOf!(page).own({ dispose: () => void started.order.push('bereich.terminal') })
    started.order.length = 0

    // Wie Electron: `before-quit`, dann `will-quit`. Keine Umgebung offen: keine Rückfrage (app-rahmen/37).
    const passed = vi.fn()
    emit('before-quit', { preventDefault: passed })
    emit('will-quit', { preventDefault: passed })

    expect(passed).not.toHaveBeenCalled()
    expect(spy.quit).not.toHaveBeenCalled()
    expect(started.order).toEqual(['bereich.terminal', 'pty.ende'])
    expect(registered()).toEqual({ ipc: 0, events: [], permissions: 0, schemes: [], menus: 0 })
    expect(processListeners()).toBe(before)
  })

  it('meldet nach einem Abbau vor „bereit“ nichts mehr an', async () => {
    let ready = (): void => {}
    const { shell, registered } = fakeShell({ ready: new Promise<void>((resolve) => (ready = resolve)) })

    compose(parts(), shell).dispose()
    ready()
    await settle()

    expect(registered()).toEqual({ ipc: 0, events: [], permissions: 0, schemes: [], menus: 0 })
    expect(started.order).not.toContain('fenster.start')
  })

  it('endet beim zweiten Start sofort, ohne etwas anzumelden', () => {
    const { shell, spy, registered } = fakeShell({ single: false })
    const host = parts()

    compose(host, shell)

    expect(spy.exit).toHaveBeenCalledWith(0)
    expect(spy.info).not.toHaveBeenCalled()
    expect(host.logged).not.toHaveBeenCalled()
    expect(registered()).toEqual({ ipc: 0, events: [], permissions: 0, schemes: [], menus: 0 })
  })

  it('hält die Rahmen jeder Seite bei einem gültigen Ticket der HTML-Vorschau (html-vorschau 4.3)', async () => {
    const { shell, emit } = fakeShell()
    const composed = compose(parts(), shell)
    await settle()
    const page = createFakeWebContents()
    emit('web-contents-created', {}, page)
    const away = {
      url: 'https://fremd.example/',
      isMainFrame: false,
      frame: { url: `minimap-preview://${'b'.repeat(64)}/?v=1` },
      preventDefault: vi.fn()
    }
    page.emit('will-frame-navigate', away)
    expect(away.preventDefault).toHaveBeenCalledOnce()
    // Ohne gültiges Ticket erfährt die Oberfläche davon nichts.
    expect(page.send).not.toHaveBeenCalled()
    composed.dispose()
  })

  it('setzt unter Windows zuerst die App-ID', () => {
    const { shell, spy } = fakeShell({ single: false })

    compose(parts('win32'), shell)

    expect(spy.setAppUserModelId).toHaveBeenCalledWith('local.minimap')
    expect(started.order[0]).toBe('hülle.appId')
  })

  it('zeigt einen Fehler beim Start und endet mit 1', async () => {
    const host = parts()
    const { shell, spy } = fakeShell({ ready: Promise.reject(new Error('kaputt')) })
    const printed = vi.spyOn(console, 'error').mockImplementation(() => {})

    const composed = compose(host, shell)
    await settle()

    expect(host.system.dialog.fatal).toHaveBeenCalledOnce()
    expect(spy.exit).toHaveBeenCalledWith(1)
    expect(printed).toHaveBeenCalledWith('Start der App:', expect.any(Error))
    printed.mockRestore()
    composed.dispose()
  })

  it('ein Fehler im Zusammenbau vor „bereit“ endet mit Meldung, Abbau und exit(1) (app-rahmen/37)', async () => {
    const before = processListeners()
    const host = parts()
    const { shell, spy, registered } = fakeShell()
    spy.useDarkTheme.mockImplementation(() => {
      throw new Error('Thema kaputt')
    })
    const printed = vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() => compose(host, shell)).not.toThrow()
    await settle()

    expect(host.system.dialog.fatal).toHaveBeenCalledWith(
      'Minimap konnte nicht starten.',
      expect.stringContaining('Thema kaputt')
    )
    expect(spy.exit).toHaveBeenCalledWith(1)
    expect(printed).toHaveBeenCalledWith('Start der App:', new Error('Thema kaputt'))
    // Abgebaut, was schon angemeldet war; kein Fenster entsteht.
    expect(registered()).toEqual({ ipc: 0, events: [], permissions: 0, schemes: [], menus: 0 })
    expect(processListeners()).toBe(before)
    expect(started.order).not.toContain('fenster.start')
    printed.mockRestore()
  })

  it('auch ein Fehler vor dem Protokoll endet mit exit(1), der Fehler steht auf der Konsole (app-rahmen/37)', () => {
    const { shell, spy } = fakeShell()
    spy.info.mockImplementation(() => {
      throw new Error('kein Profil')
    })
    const printed = vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() => compose(parts(), shell)).not.toThrow()

    expect(spy.exit).toHaveBeenCalledWith(1)
    expect(printed).toHaveBeenCalledWith('Start der App:', new Error('kein Profil'))
    printed.mockRestore()
  })

  it('öffnet kein Fenster, solange das Beenden läuft: second-instance und activate bleiben still (app-rahmen/37)', async () => {
    const { shell, emit } = fakeShell()
    const composed = compose(parts(), shell)
    await settle()
    started.order.length = 0

    // Beschlossen: Electron schließt jetzt die Fenster, `will-quit` steht noch aus.
    emit('before-quit', { preventDefault: vi.fn() })
    emit('second-instance')
    emit('activate')

    expect(started.order).toEqual([])
    composed.dispose()
  })

  it('bleibt auf macOS ohne Fenster offen', async () => {
    const { shell, spy, emit } = fakeShell()
    const composed = compose(parts('darwin'), shell)
    await settle()

    emit('window-all-closed')

    expect(spy.quit).not.toHaveBeenCalled()
    composed.dispose()
  })
})
