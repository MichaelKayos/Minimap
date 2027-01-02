/**
 * Der Zusammenbau, zweiter Teil (architecture/64): Protokoll, Rechte der Seiten und zwei
 * Aufrufe von `compose` nebeneinander. Die Ersatzteile stehen in `compose-fakes.ts`.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { compose } from '@src/main/app/compose'
import type { Leave } from '@src/main/windows/leave'
import { ollamaSettings, type Settings } from '@src/main/settings'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { WindowPart } from '@src/main/page/connection-scope'
import { app } from '@src/shared/contract/app'
import { explorer } from '@src/shared/contract/explorer'
import { preview } from '@src/shared/contract/preview'
import { search } from '@src/shared/contract/search'
import { settings as settingsContract } from '@src/shared/contract/settings'
import { view } from '@src/shared/contract/view'
import { fakePage } from '@tests/fakes/connection'
import { asContents, createFakeWebContents } from '@tests/unit/fake-window'
import { fakeShell, host, parts, run, settle, started, useComposeFolder } from './compose-fakes'

useComposeFolder()

describe('compose: Protokoll und Rechte', () => {
  it('überlässt ausschließlich registrierte Browser-Gäste ihrer Quellprüfung', async () => {
    const { shell, emit } = fakeShell()
    const given = parts()
    const browser = given.browserHost()
    given.browserHost = () => browser
    const registered = new Set<number>()
    vi.spyOn(browser, 'isGuest').mockImplementation((page) => registered.has(page.pageId))
    const composed = compose(given, shell)
    await settle()
    const page = createFakeWebContents({ url: 'http://localhost:5173/' })
    emit('web-contents-created', {}, asContents(page))
    const attempt = () => {
      const event = { url: 'http://localhost:5173/test', isMainFrame: false, preventDefault: vi.fn() }
      page.emit('will-navigate', event)
      page.emit('will-frame-navigate', event)
      return event.preventDefault
    }
    expect(attempt()).toHaveBeenCalledTimes(2)
    registered.add(page.id)
    expect(attempt()).not.toHaveBeenCalled()
    registered.delete(page.id)
    expect(attempt()).toHaveBeenCalledTimes(2)
    composed.dispose()
  })
  it('reicht sein Protokoll an die Routen: Fehler landen in der Datei im Ordner der Protokolle (architecture/80)', async () => {
    const { shell, send } = fakeShell()
    const printed = vi.spyOn(console, 'error').mockImplementation(() => {})

    const composed = compose(parts(), shell)
    await settle()
    // Die Route der App meldet einen Fehler der Oberfläche über ihr Protokoll.
    send(
      app.reportError.channel,
      { id: 1 },
      { operation: 'Board laden', type: 'TypeError', message: 'kaputt', frames: [] }
    )
    // Der Router protokolliert eine gescheiterte Nachricht.
    send(app.focusWindow.channel, { id: 2 })
    await settle()

    const lines = readFileSync(join(run.folder, 'logs', 'main.log'), 'utf8')
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as Record<string, unknown>)
    expect(lines).toContainEqual(
      expect.objectContaining({ operation: 'renderer: Board laden', type: 'TypeError', message: 'kaputt' })
    )
    expect(lines).toContainEqual(
      expect.objectContaining({ operation: `Nachricht ${app.focusWindow.channel}`, message: 'Fenster weg' })
    )
    printed.mockRestore()
    composed.dispose()
  })

  it('schreibt eine Zeile „start“ mit den Abschnitten, sobald die Oberfläche bedienbar ist (performance/03)', async () => {
    const { shell, send } = fakeShell()
    let at = 5_000
    const startClock = { origin: 5_000, now: () => (at += 40) }

    const composed = compose({ ...parts(), startClock }, shell)
    await settle()
    send(app.reportStart.channel, { id: 1 }, { firstPaint: 5_300, usable: 5_450 })
    send(app.reportStart.channel, { id: 1 }, { firstPaint: 5_500, usable: 5_900 })
    await settle()

    const lines = readFileSync(join(run.folder, 'logs', 'main.log'), 'utf8')
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as Record<string, unknown>)
    expect(lines.filter((line) => line['operation'] === 'start')).toEqual([
      expect.objectContaining({ level: 'info', ready: 40, window: 80, 'first-paint': 300, usable: 450 })
    ])
    composed.dispose()
  })

  it('gibt den Teilen mit Protokoll die Einstellungen: Ollama liest daraus Port und Kontext je Modell (ollama-integration/09)', async () => {
    const { shell } = fakeShell()
    const stored = { ollamaPort: 11500, ollamaContexts: { 'qwen3:1.7b': 16384 } }
    writeFileSync(join(run.folder, 'settings.json'), JSON.stringify(stored))
    const given = parts()
    const composed = compose(given, shell)
    await settle()
    const settings = (given.logged.mock.calls[0] as unknown[] | undefined)?.[3] as () => Pick<Settings, 'get'>
    const ollama = ollamaSettings(settings)
    expect(ollama.port()).toBe(11500)
    expect(ollama.contextLength('qwen3:1.7b')).toBe(16384)
    expect(ollama.contextLength('llama3.2:1b')).toBe(8192)
    composed.dispose()
  })

  it('zieht ein altes Profil um; das Fenster liest und setzt wie bisher (app-rahmen/120)', async () => {
    const stored = { closeButton: 'quit', contextThresholds: [10, 20, 30], workflowLayout: 'list' }
    writeFileSync(join(run.folder, 'settings.json'), JSON.stringify(stored))
    const { shell, send, invoke } = fakeShell()
    const composed = compose(parts(), shell)
    await settle()
    const page = fakePage(1)
    await expect(invoke(settingsContract.all.channel, page)).resolves.toMatchObject(stored)
    send(settingsContract.set.channel, page, { key: 'closeButton', value: 'tray' })
    await expect(invoke(settingsContract.all.channel, page)).resolves.toMatchObject({ ...stored, closeButton: 'tray' })
    const read = (name: string): unknown => JSON.parse(readFileSync(join(run.folder, name), 'utf8'))
    expect(read('settings.json')).toEqual(stored)
    expect(read('setting-values.json')).toMatchObject({
      'core.closeButton': 'tray',
      'core.contextThresholds': [10, 20, 30]
    })
    composed.dispose()
  })

  it('verweigert jedes Recht und folgt dem Lebenszyklus', async () => {
    const { shell, spy, emit, permissions } = fakeShell()

    const composed = compose(parts(), shell)
    await settle()
    for (const permission of ['media', 'geolocation', 'notifications', 'clipboard-read', 'openExternal', 'unknown']) {
      expect(permissions.allows?.(permission), permission).toBe(false)
    }

    // Ein zweiter Start holt die App nach vorn.
    emit('second-instance')
    expect(started.order).toContain('fenster.nachVorn')
    // Ohne Fenster öffnet die Aktivierung die Startseite.
    started.order.length = 0
    emit('activate')
    expect(started.order).toEqual(['fenster.start'])
    started.pages = [{ pageId: 1 } satisfies Pick<Page, 'pageId'>]
    emit('activate')
    expect(started.order).toEqual(['fenster.start'])
    // Nur verborgene Fenster: Das Dock zeigt das zuletzt benutzte wieder (ADR 0025, app-rahmen/79).
    started.visible = false
    emit('activate')
    expect(started.order).toEqual(['fenster.start', 'fenster.nachVorn'])
    // Unter Linux endet die App mit dem letzten Fenster, über den Ablauf zum Beenden.
    emit('window-all-closed')
    expect(spy.quit).toHaveBeenCalledOnce()
    composed.dispose()
  })
})

describe('compose: das Fenster am Tor (agenten-zugriff/43)', () => {
  it('eine Route auf den Katalog kommt beim echten Tor an, auch ohne den MCP-Server von Minimap', async () => {
    writeFileSync(join(run.folder, 'settings.json'), JSON.stringify({ mcpServerMinimap: false }))
    const { shell, send, invoke } = fakeShell()
    const composed = compose(parts(), shell)
    await settle()
    const page = fakePage(1)
    const subject = { kind: 'page', page: 'archive' }
    send(view.changed.channel, page, { subject, included: false })
    // Dasselbe Tor (`agentGate`) nimmt der Verweis „Bild“; seinen Weg dorthin prüft `../ipc/routes/native-glance.test.ts`.
    await expect(invoke(view.show.channel, page, {})).resolves.toMatchObject({
      ok: true,
      value: { environment: run.folder, subject }
    })
    composed.dispose()
  })
})

describe('zwei Aufrufe von compose (architecture/94)', () => {
  it('teilen keinen Zustand: Eine offene Rückfrage der einen Instanz sieht die andere nicht', async () => {
    const first = fakeShell()
    const second = fakeShell()
    const one = compose(parts(), first.shell)
    const two = compose(parts(), second.shell)
    await settle()
    const [windowsOne, windowsTwo] = host.windowParts
    expect(host.windowParts).toHaveLength(2)
    // Die Fenster nehmen nur `askToLeave`; das Objekt dahinter hat auch `answerLeave`.
    const leaveOne = windowsOne!.leave as Leave
    const leaveTwo = windowsTwo!.leave as Leave
    // Eigene Bereiche der Fenster und eigene Rückfragen je Instanz.
    expect(windowsOne!.scopeOf).not.toBe(windowsTwo!.scopeOf)
    expect(leaveOne).not.toBe(leaveTwo)

    const page = createFakeWebContents()
    first.emit('web-contents-created', {}, asContents(page))
    let settled: boolean | undefined
    const asked = leaveOne
      .askToLeave(asContents(page), { message: vi.fn(async () => 1) }, windowsOne!.scopeOf)
      .then((allowed) => (settled = allowed))
    const requestId = page.send.mock.lastCall![1] as number

    // Die andere Instanz kennt die Nummer nicht: Ihre Antwort ändert nichts.
    leaveTwo.answerLeave(requestId, true, asContents(page))
    await settle()
    expect(settled).toBeUndefined()

    leaveOne.answerLeave(requestId, false, asContents(page))
    await asked
    expect(settled).toBe(false)

    one.dispose()
    two.dispose()
  })

  it('teilen keinen WindowPart: Explorer, Vorschau, Canvas und Suche baut jeder Zusammenbau selbst (architecture/99)', async () => {
    const used = [vi.spyOn(WindowPart.prototype, 'of'), vi.spyOn(WindowPart.prototype, 'find')]
    const partsOf = async (shell: ReturnType<typeof fakeShell>): Promise<Set<unknown>> => {
      for (const spy of used) spy.mockClear()
      const page = fakePage(7)
      started.environmentPages = [page]
      shell.send(explorer.showFolders.channel, page, [])
      shell.send(preview.show.channel, page, { slot: 'p1' })
      // Der Kanal als Text: Der Test übersetzt auch ohne die Kern-Erweiterung Canvas (erweiterungen/22).
      shell.send('canvas.show', page, { slot: 'p1' })
      shell.send(search.stop.channel, page)
      await settle()
      return new Set(used.flatMap((spy) => spy.mock.contexts))
    }
    const first = fakeShell()
    const second = fakeShell()
    const one = compose(parts(), first.shell)
    const two = compose(parts(), second.shell)
    await settle()

    const partsOne = await partsOf(first)
    const partsTwo = await partsOf(second)

    // Je Bereich ein Teil: Explorer, Vorschau, Canvas, Suche. Branch und Checkout gehören der Umgebung (git/12).
    expect(partsOne.size).toBe(4)
    expect(partsTwo.size).toBe(4)
    expect([...partsOne].filter((part) => partsTwo.has(part))).toEqual([])
    for (const spy of used) spy.mockRestore()
    one.dispose()
    two.dispose()
  })
})
