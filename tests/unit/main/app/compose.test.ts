/**
 * Der Zusammenbau ohne Electron (architecture/64), ohne `vi.mock` (architecture/92): Alle
 * Teile kommen als `AppParts` und Hülle herein. Fenster, Menüs, Aufzeichnung und PTY sind hier
 * ersetzt und zählen nur in der Reihenfolge des Starts mit; App-Daten, Sprache,
 * Sessions und Routen sind die echten.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { messages } from '@src/shared/i18n/current'
import { PROMPT_CATALOGUE } from '@src/shared/prompts/catalogue'
import { inboxHost } from '@src/main/adapters/app-data/inbox-host'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import { fakeAppTray } from '@tests/fakes/app-tray'
import { compose } from '@src/main/app/compose'
import { asContents, createFakeWebContents } from '@tests/unit/fake-window'
import { fakeShell, host, parts, processListeners, run, settle, started, useComposeFolder } from './compose-fakes'
import type { PtyPort } from '@src/main/ports/pty'

useComposeFolder()

/** Die Zeile `Start der App`, die das Protokoll auf stdout schrieb (architecture/120). */
function startFailure(stdout: { mock: { calls: unknown[][] } }): unknown {
  return stdout.mock.calls
    .map(([line]) => JSON.parse(String(line)) as Record<string, unknown>)
    .find((entry) => entry['operation'] === 'Start der App')
}

describe('compose', () => {
  it('öffnet dem Studio nur die Lesesicht dieses Starts und räumt sie beim Beenden auf', () => {
    const { shell } = fakeShell()
    const observe = vi.fn<NonNullable<import('@src/main/app/app-parts').AppParts['runtimeInventory']>>()
    const app = compose({ ...parts(), runtimeInventory: observe }, shell)
    const read = observe.mock.calls[0]?.[0]
    expect(read?.().providers).toContainEqual({ id: 'fake', availability: 'registered' })
    expect(read?.().providers).toContainEqual({ id: 'codex', availability: 'unavailable' })
    expect(read?.().instances).toEqual([])
    app.dispose()
    expect(read?.().providers).toEqual([])
  })

  it('fragt Kontingente nach den Einstellungen ohne Chat ab und lässt den Fensterstart weiterlaufen', async () => {
    const { shell } = fakeShell()
    const read = vi.fn(async () => [])
    const composed = compose(
      { ...parts(), accountQuotas: () => [{ id: 'antigravity', installed: async () => true, read }] },
      shell
    )
    try {
      await settle()
      expect(started.order).toContain('fenster.start')
      expect(read).toHaveBeenCalledTimes(1)
    } finally {
      composed.dispose()
    }
  })
  it('startet in fester Reihenfolge: erst die Instanz, dann Ordner und Ereignisse, nach „bereit“ Rechte, Routen, Menü und Fenster', async () => {
    const { shell } = fakeShell()

    const composed = compose(parts(), shell)
    await settle()

    expect(started.order).toEqual([
      'hülle.einzigeInstanz',
      'hülle.angaben',
      'fenster.anlegen',
      // Vor „bereit“ (reliability/11).
      'absturzberichte',
      'hülle.dunkel',
      'hülle.on:web-contents-created',
      // Der Schutz jeder Seite, vor dem ersten Fenster (security/07).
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
      'hülle.schema:minimap-image',
      // Die Bündel der Nutzer-Erweiterungen (erweiterungen/10).
      'hülle.schema:minimap-extension',
      'sprache',
      'menü',
      'fenster.start',
      // Nach dem ersten Fenster: Es lädt, während `claude` antwortet.
      'claude.prüfen',
      'hülle.on:activate'
    ])
    composed.dispose()
  })

  it('räumt nach dem ersten Fenster auf, ohne darauf zu warten, und gibt die Sperre erst beim Abbau frei (sandbox-projekt/06)', async () => {
    const { shell } = fakeShell()
    const acquire = vi.fn(() => {
      started.order.push('sandbox.sperre')
      return true
    })
    const dispose = vi.fn()
    const app = parts()
    const composed = compose({ ...app, sandbox: { ...app.sandbox, lock: () => ({ acquire, dispose }) } }, shell)
    expect(acquire).not.toHaveBeenCalled()
    await settle()
    expect(started.order.indexOf('sandbox.sperre')).toBeGreaterThan(started.order.indexOf('fenster.start'))
    expect(dispose).not.toHaveBeenCalled()
    composed.dispose()
    expect(dispose).toHaveBeenCalledOnce()
  })

  it('baut alles wieder ab: Danach ist kein Handler, kein Ereignis und kein Recht mehr angemeldet', async () => {
    const before = processListeners()
    const { shell, registered } = fakeShell()

    const composed = compose(parts(), shell)
    await settle()
    expect(registered().ipc).toBeGreaterThan(0)
    expect(registered().events).toHaveLength(8)
    expect(registered().permissions).toBe(1)
    expect(registered().schemes).toEqual(['minimap-preview', 'minimap-image', 'minimap-extension'])
    expect(registered().menus).toBe(1)
    expect(processListeners()).toBe(before + 2)

    composed.dispose()
    composed.dispose()

    // Auch das Menü ist abgemeldet.
    expect(registered()).toEqual({ ipc: 0, events: [], permissions: 0, schemes: [], menus: 0 })
    expect(processListeners()).toBe(before)
  })

  it('hängt die Bereiche der Fenster an den Abbau: Fehler im Bereich landen im Protokoll, danach hört niemand mehr auf neue Seiten (architecture/84)', async () => {
    const { shell, emit, registered } = fakeShell()
    const printed = vi.spyOn(console, 'error').mockImplementation(() => {})
    const composed = compose(parts(), shell)
    await settle()
    expect(registered().events).toContain('web-contents-created')

    // Eine Seite entsteht; was an ihrem Bereich hängt, endet mit ihr, auch wenn es scheitert.
    const page = createFakeWebContents()
    emit('web-contents-created', {}, asContents(page))
    host.scopeOf!(asContents(page)).own({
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
    host.scopeOf!(asContents(later)).own(held)
    composed.dispose()
    expect(registered().events).not.toContain('web-contents-created')
    expect(held.dispose).toHaveBeenCalledOnce()
    printed.mockRestore()
  })

  it('wärmt den PTY-Port nach „bereit“ vor und beendet ihn mit dem Abbau genau einmal (architecture/81)', async () => {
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

  it('gibt nach dem Beenden jede Ressource frei, die own() bekommen hat: erst die Bereiche der Fenster, dann den PTY-Port (architecture/89)', async () => {
    const before = processListeners()
    const { shell, spy, emit, registered } = fakeShell()
    compose(parts('win32'), shell)
    await settle()
    // Ein Terminal im Bereich eines Fensters, das beim Beenden noch lebt.
    const page = createFakeWebContents()
    emit('web-contents-created', {}, asContents(page))
    host.scopeOf!(asContents(page)).own({ dispose: () => void started.order.push('bereich.terminal') })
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

  it('gibt den Turns die Prompttexte in der Sprache der App, erst beim Turn gefragt (cli-aufrufe/17)', () => {
    const { shell } = fakeShell()
    const host = { ...parts(), fixedLanguage: () => 'de' as const }
    const composed = compose(host, shell)
    try {
      const prompts = host.logged.mock.calls[0]?.at(5) as (() => { filled(id: 'turn.decision'): string }) | undefined
      expect(prompts?.().filled('turn.decision')).toBe(PROMPT_CATALOGUE.texts.de['turn.decision'])
    } finally {
      composed.dispose()
    }
  })

  it('hält die Rahmen jeder Seite bei einem gültigen Ticket der HTML-Vorschau (html-vorschau 4.3)', async () => {
    const { shell, emit } = fakeShell()
    const composed = compose(parts(), shell)
    await settle()
    const page = createFakeWebContents()
    emit('web-contents-created', {}, asContents(page))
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

    expect(spy.setAppUserModelId).toHaveBeenCalledWith('io.github.michaelkayos.minimap')
    expect(started.order[0]).toBe('hülle.appId')
  })

  // release-workflow/03: Weichen sie ab, gehören Taskleiste und Blinken unter Windows nicht zum installierten Programm.
  it('setzt als App-ID genau die appId aus electron-builder.yml', () => {
    const builder = readFileSync(new URL('../../../../electron-builder.yml', import.meta.url), 'utf8')
    const { appId } = v.parse(v.object({ appId: v.string() }), parse(builder))
    const { shell, spy } = fakeShell({ single: false })

    compose(parts('win32'), shell)

    expect(spy.setAppUserModelId).toHaveBeenCalledWith(appId)
  })

  it('zeigt einen Fehler beim Start und endet mit 1', async () => {
    const host = parts()
    const { shell, spy } = fakeShell({ ready: Promise.reject(new Error('kaputt')) })
    const printed = vi.spyOn(console, 'log').mockImplementation(() => {})

    const composed = compose(host, shell)
    await settle()

    expect(host.system.dialog.fatal).toHaveBeenCalledOnce()
    expect(spy.exit).toHaveBeenCalledWith(1)
    expect(startFailure(printed)).toMatchObject({ level: 'error', message: 'kaputt' })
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
    const printed = vi.spyOn(console, 'log').mockImplementation(() => {})

    expect(() => compose(host, shell)).not.toThrow()
    await settle()

    expect(host.system.dialog.fatal).toHaveBeenCalledWith(
      'Minimap konnte nicht starten.',
      expect.stringContaining('Thema kaputt')
    )
    expect(spy.exit).toHaveBeenCalledWith(1)
    expect(startFailure(printed)).toMatchObject({ level: 'error', message: 'Thema kaputt' })
    // Abgebaut, was schon angemeldet war; kein Fenster entsteht.
    expect(registered()).toEqual({ ipc: 0, events: [], permissions: 0, schemes: [], menus: 0 })
    expect(processListeners()).toBe(before)
    expect(started.order).not.toContain('fenster.start')
    printed.mockRestore()
  })

  it('auch ein Fehler vor dem Protokoll endet mit exit(1), der Fehler steht auf stdout (app-rahmen/37, architecture/120)', () => {
    const { shell, spy } = fakeShell()
    spy.info.mockImplementation(() => {
      throw new Error('kein Profil')
    })
    const printed = vi.spyOn(console, 'log').mockImplementation(() => {})

    expect(() => compose(parts(), shell)).not.toThrow()

    expect(spy.exit).toHaveBeenCalledWith(1)
    expect(startFailure(printed)).toMatchObject({ level: 'error', message: 'kein Profil' })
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

  it('mit Tray verbirgt Schließen, und das letzte Fenster beendet die App nicht (ADR 0025, app-rahmen/79)', async () => {
    const { shell, spy, emit } = fakeShell()
    const tray = fakeAppTray()
    const composed = compose({ ...parts('win32'), appTray: tray.port }, shell)
    expect(host.windowParts.at(-1)?.hidesOnClose()).toBe(false)
    await settle()
    expect(host.windowParts.at(-1)?.hidesOnClose()).toBe(true)
    emit('window-all-closed')
    await settle()
    expect(spy.quit).not.toHaveBeenCalled()
    // Der Tray der App steht (app-rahmen/78), aber ohne Einträge der Inbox.
    expect(tray.created).toBe(1)
    expect(tray.states.some((state) => state.sections.length > 0)).toBe(false)
    composed.dispose()
  })

  it('ohne Tray schließt Schließen wie bisher, und das letzte Fenster beendet die App (Ticket 81)', async () => {
    const { shell, spy, emit } = fakeShell()
    const tray = fakeAppTray({ available: false })
    const composed = compose({ ...parts('linux'), appTray: tray.port }, shell)
    await settle()
    expect(tray.created).toBe(1)
    expect(host.windowParts.at(-1)?.hidesOnClose()).toBe(false)
    emit('window-all-closed')
    await vi.waitFor(() => expect(spy.quit).toHaveBeenCalledOnce())
    composed.dispose()
  })

  it('merkt den Hinweis beim ersten Verbergen in den Einstellungen (app-rahmen/79)', async () => {
    const { shell } = fakeShell()
    const composed = compose(parts('win32'), shell)
    await settle()
    const { closeHint } = host.windowParts.at(-1)!
    expect(closeHint.shown()).toBe(false)
    closeHint.remember()
    expect(closeHint.shown()).toBe(true)
    composed.dispose()
  })

  it('behält eine genehmigte Hintergrundzustellung bis zum ausdrücklichen Beenden', async () => {
    const { shell, spy, emit } = fakeShell()
    const tray = fakeAppTray()
    const given = parts('win32')
    const composed = compose(
      {
        ...given,
        appTray: tray.port,
        gitFiles: nodeGitFiles,
        pluginPorts: {
          ...given.pluginPorts,
          inboxHost: (file) => ({
            ...inboxHost(file),
            bind: async () => ({ value: 'genehmigt' }),
            elect: async () => ({
              value: { owner: true, connect: async () => ({ reason: 'unavailable' }), dispose: async () => {} }
            })
          })
        },
        profile: (...args) => {
          const data = given.profile(...args)
          data.inbox.setBackground('genehmigt', true)
          return data
        }
      },
      shell
    )
    await settle()
    const window = host.windowParts.at(-1)?.onEnvironmentOpen?.(absolutePath(run.folder))
    await vi.waitFor(() => expect(tray.last()?.sections[0]?.status).toBe(messages().inboxBackground.status(1, 0, 0)))
    window?.dispose()
    emit('window-all-closed')
    await settle()
    expect(spy.quit).not.toHaveBeenCalled()
    // Linksklick und „Beenden“ gehören dem Tray der App (app-rahmen/78), der Notstopp der Inbox.
    tray.actions?.showLast()
    expect(started.order).toContain('fenster.nachVorn')
    tray.actions?.quit()
    await vi.waitFor(() => expect(spy.quit).toHaveBeenCalledOnce())
    composed.dispose()
    expect(tray.created).toBe(1)
    expect(tray.disposed).toBe(1)
  })

  it('stellt den Tray der App ab „bereit“ bis zum Abbau auf, ohne Inbox im Hintergrund (app-rahmen/78)', async () => {
    const { shell } = fakeShell()
    const tray = fakeAppTray()
    const composed = compose({ ...parts('darwin'), appTray: tray.port }, shell)
    expect(tray.created).toBe(0)
    await settle()
    expect(tray.created).toBe(1)
    expect(tray.last()).toEqual({ folders: [], autopilot: 'off', sections: [] })
    composed.dispose()
    expect(tray.disposed).toBe(1)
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
