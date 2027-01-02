/**
 * Der Kern ohne Fenster (agenten-zugriff/32): der Zusammenbau der App mit Ersatzteilen, gestartet wie von `minimap
 * serve`. Geprüft wird, was er ohne Fenster anders macht, und was er der CLI wann meldet.
 */
import { describe, expect, it, vi } from 'vitest'
import type { AppParts } from '@src/main/app/app-parts'
import * as extensionHost from '@src/main/app/extension-host-parts'
import { serveCore } from '@src/main/app/serve-core'
import { QUESTION_TIMEOUT_MS } from '@src/main/page/window-question'
import { app as appContract } from '@src/shared/contract/app'
import { absolutePath } from '@src/shared/brands'
import { channel, serve } from './serve-core.testutil'
import { doorStopRequest } from '@src/shared/agent-api/door-frames'
import type { AgentDoorListener } from '@src/main/ports/agent-api-door'
import { memoryAgentDoor } from '@tests/fakes/agent-door'
import { fakeAppTray } from '@tests/fakes/app-tray'
import { deferred } from '@tests/support/deferred'
import { fakeShell, host, parts, run, settle, started, useComposeFolder } from './compose-fakes'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'

useComposeFolder()

/** Was das Terminal mitliest, im Profil dieses Laufs. */
const filesOf = (folder: string) => ({
  log: join(folder, 'logs', 'main.log'),
  performance: join(folder, 'logs', 'performance.log'),
  events: join(folder, 'events')
})

describe('Kern ohne Fenster', () => {
  it('nimmt die Einzelinstanz, meldet die Routen an, öffnet aber weder Fenster noch Tray', async () => {
    const tray = fakeAppTray()
    const { app, events, registered } = serve({ appTray: tray.port })
    await settle()
    expect(events).toEqual([{ event: 'ready', server: 'on', files: filesOf(run.folder) }])
    expect(started.order).toContain('hülle.einzigeInstanz')
    expect(started.order).not.toContain('fenster.start')
    expect(tray.created).toBe(0)
    expect(registered().ipc).toBeGreaterThan(0)
    app.dispose()
  })

  it('gibt wartende Erweiterungen vom Host mit der Bereitschaft an die CLI weiter', async () => {
    const original = extensionHost.hostOf
    const hostOf = vi
      .spyOn(extensionHost, 'hostOf')
      .mockImplementation((...args) => ({ ...original(...args), waitingForTrust: async () => true }))
    try {
      const { app, events } = serve()
      await settle()
      expect(events).toEqual([{ event: 'ready', server: 'on', waiting: true, files: filesOf(run.folder) }])
      app.dispose()
    } finally {
      hostOf.mockRestore()
    }
  })

  it('schreibt kein Protokoll auf stdout: Das gehört den Ereignissen', async () => {
    const stdout = vi.spyOn(process.stdout, 'write').mockReturnValue(true)
    const { app } = serve()
    await settle()
    const lines = stdout.mock.calls.length
    stdout.mockRestore()
    expect(lines).toBe(0)
    app.dispose()
  })

  it('ist erst bereit, wenn die Tür offen ist, und beendet sich nicht vorher', async () => {
    const opening = deferred<AgentDoorListener>()
    const close = vi.fn()
    const late = { address: 'spät', open: () => opening.promise }
    const { events, on, spy } = serve({ agentDoorHost: () => late })
    await settle()
    expect(events).toEqual([])
    on.line('stop')
    expect(spy.quit).not.toHaveBeenCalled()
    opening.resolve({ address: 'spät', dispose: close })
    await settle()
    expect(events).toEqual([{ event: 'ready', server: 'on', files: filesOf(run.folder) }])
    expect(spy.quit).toHaveBeenCalledOnce()
    expect(close).toHaveBeenCalledOnce()
  })

  it.each(['line', 'signal', 'end'] as const)('endet geordnet und schließt die Tür (%s)', async (way) => {
    const door = memoryAgentDoor()
    const { on, spy, registered } = serve({ agentDoorHost: () => door.host })
    await settle()
    expect(door.isOpen()).toBe(true)
    on.line('etwas anderes')
    expect(spy.quit).not.toHaveBeenCalled()
    on[way]('stop')
    await settle()
    expect(spy.quit).toHaveBeenCalledOnce()
    expect(spy.exit).not.toHaveBeenCalled()
    expect(door.isOpen()).toBe(false)
    expect(registered().ipc).toBe(0)
  })

  it('meldet sich für Signale erst an, wenn die Hülle bereit ist', async () => {
    const opening = deferred<void>()
    const cli = channel()
    const onSignal = vi.spyOn(cli.port, 'onSignal')
    const app = serveCore(parts(), fakeShell({ ready: opening.promise }).shell, cli.port)
    await settle()
    expect(onSignal).not.toHaveBeenCalled()
    opening.resolve()
    await settle()
    expect(onSignal).toHaveBeenCalledOnce()
    app.dispose()
  })

  it('beendet Electron ihn, während die Tür noch öffnet, wartet er auf sie und räumt sie weg', async () => {
    const opening = deferred<AgentDoorListener>()
    const close = vi.fn()
    const { emit, spy } = serve({ agentDoorHost: () => ({ address: 'spät', open: () => opening.promise }) })
    const event = { preventDefault: vi.fn() }
    emit('before-quit', event)
    expect(event.preventDefault).toHaveBeenCalledOnce()
    await settle()
    await settle()
    expect(spy.quit).not.toHaveBeenCalled()
    opening.resolve({ address: 'spät', dispose: close })
    await settle()
    expect(spy.quit).toHaveBeenCalledOnce()
    expect(close).toHaveBeenCalledOnce()
  })

  it('beendet Electron ihn und nichts läuft, lässt er es durch: Sonst bräche unter macOS das Abmelden ab', async () => {
    const { emit, app } = serve()
    await settle()
    const event = { preventDefault: vi.fn() }
    emit('before-quit', event)
    expect(event.preventDefault).not.toHaveBeenCalled()
    app.dispose()
  })

  describe('mit ungespeicherten Änderungen', () => {
    /** Die Seite einer Umgebung hat Ungespeichertes; ihr Fenster ist offen oder liegt im Tray. */
    async function working(
      visible: boolean,
      door = memoryAgentDoor(),
      shell = fakeShell(),
      tray = fakeAppTray(),
      system: 'linux' | 'win32' | 'darwin' = 'linux'
    ) {
      const given = parts(system)
      const page = {
        ...{ kind: 'window', id: 'seite', pageId: 1 },
        ...{ isClosed: () => false, isCrashed: () => false, isLoading: () => false },
        // Wie die Oberfläche: Sie antwortet gleich, ohne den Nutzer zu fragen.
        send(channel: string, requestId: number) {
          if (channel === appContract.unsavedQuestion.channel)
            core.send(appContract.answerUnsaved.channel, page, { requestId, unsaved: true })
        }
      }
      const environment = { page, environment: { path: run.folder, name: 'Projekt' } }
      const over: Partial<AppParts> = {
        ...given,
        appTray: tray.port,
        agentDoorHost: () => door.host,
        windows: (windowParts) => {
          const windows = given.windows(windowParts)
          const registry = { ...windows.registry, environmentPages: () => [environment] }
          return { ...windows, registry } as unknown as typeof windows
        }
      }
      const core = serve(over, shell)
      started.visible = visible
      // Auch das versteckte Fenster im Tray bleibt beim EnvironmentService angemeldet.
      host.windowParts.at(-1)?.onEnvironmentOpen?.(absolutePath(run.folder))
      await settle()
      core.events.length = 0
      return { ...core, dialog: given.system.dialog }
    }

    it('zwei Abmeldeversuche öffnen am Mac nur einen Hinweis', async () => {
      const answer = deferred<number>()
      const { emit, app, dialog } = await working(false, undefined, undefined, undefined, 'darwin')
      vi.mocked(dialog.message).mockReturnValue(answer.promise)
      emit('before-quit', { preventDefault: vi.fn() })
      await settle()
      emit('before-quit', { preventDefault: vi.fn() })
      await settle()
      expect(dialog.message).toHaveBeenCalledOnce()
      answer.resolve(0)
      await settle()
      app.dispose()
    })

    it.each([0, 1])('macOS fragt vor dem Abmelden ohne Fenster, Wahl %i', async (choice) => {
      const door = memoryAgentDoor()
      const { app, emit, dialog, spy } = await working(false, door, undefined, undefined, 'darwin')
      vi.mocked(dialog.message).mockResolvedValue(choice)
      const event = { preventDefault: vi.fn() }
      emit('before-quit', event)
      expect(event.preventDefault).toHaveBeenCalledOnce()
      await settle()
      expect(dialog.message).toHaveBeenCalledWith(
        null,
        expect.objectContaining({ message: expect.stringContaining('ungespeicherte'), cancelId: 0 })
      )
      expect(spy.quit).toHaveBeenCalledTimes(choice)
      expect(door.isOpen()).toBe(choice === 0)
      app.dispose()
    })
    it.each([true, false])('Windows hält die Abmeldung nur mit offenem Fenster auf, sichtbar %s', async (visible) => {
      const door = memoryAgentDoor()
      const { emit, app } = await working(visible, door, undefined, undefined, 'win32')
      const event = { preventDefault: vi.fn() }
      emit('query-session-end', event)
      expect(event.preventDefault).toHaveBeenCalledTimes(Number(visible))
      emit('session-end')
      await settle()
      expect(door.isOpen()).toBe(false)
      app.dispose()
    })
    it.each(['linux', 'win32', 'darwin'] as const)('Sitzungsende mit ungespeicherter Arbeit auf %s', async (system) => {
      const shell = fakeShell()
      const watch = vi.fn((_id: string, _end: (event?: { preventDefault(): void }) => void) => ({ dispose: vi.fn() }))
      shell.shell.watchSessionEnd = watch
      const door = memoryAgentDoor()
      const { app, dialog } = await working(false, door, shell, undefined, system)
      if (system === 'darwin') expect(watch).not.toHaveBeenCalled()
      else {
        expect(watch).toHaveBeenCalledWith(system, expect.any(Function))
        const preventDefault = vi.fn()
        watch.mock.calls[0]![1](system === 'linux' ? { preventDefault } : undefined)
        expect(preventDefault).toHaveBeenCalledTimes(system === 'linux' ? 1 : 0)
        await settle()
        expect(door.isOpen()).toBe(false)
        expect(dialog.message).not.toHaveBeenCalled()
      }
      app.dispose()
    })
    it.each(['before-quit'] as const)(
      'hält er ein fremdes Beenden an, jedes Mal, und öffnet keinen Dialog (%s)',
      async (name) => {
        const { app, emit, events, spy, dialog } = await working(false)
        for (const times of [1, 2]) {
          const event = { preventDefault: vi.fn() }
          emit(name, event)
          expect(event.preventDefault).toHaveBeenCalledOnce()
          await settle()
          expect(events).toEqual(Array(times).fill({ event: 'busy', reason: 'unsaved-changes' }))
        }
        expect(spy.quit).not.toHaveBeenCalled()
        expect(dialog.message).not.toHaveBeenCalled()
        app.dispose()
      }
    )

    it('nennt er auf ein Signal den Grund und läuft weiter; ein zweites gleich danach beendet ihn', async () => {
      const door = memoryAgentDoor()
      const { on, events, spy } = await working(false, door)
      on.signal('stop')
      await settle()
      expect(events).toEqual([{ event: 'busy', reason: 'unsaved-changes' }])
      expect(spy.quit).not.toHaveBeenCalled()
      expect(door.isOpen()).toBe(true)
      on.signal('stop')
      expect(spy.quit).toHaveBeenCalledOnce()
      expect(spy.exit).not.toHaveBeenCalled()
      expect(door.isOpen()).toBe(false)
    })

    it('nennt minimap stop an der Tür denselben Grund, auch mit ausgeschaltetem Server minimap', async () => {
      writeFileSync(join(run.folder, 'settings.json'), JSON.stringify({ mcpServerMinimap: false }))
      const door = memoryAgentDoor()
      const { app, spy } = await working(false, door)
      expect(await door.client.ask(doorStopRequest())).toMatchObject({
        reply: { ok: false, reason: 'unsaved-changes' }
      })
      expect(spy.quit).not.toHaveBeenCalled()
      app.dispose()
    })

    it.each([
      ['mit Anzeige fragt der Ablauf, obwohl kein Fenster offen ist', true, 1],
      ['ohne Anzeige bleibt es beim Kern, der weiterläuft', false, 0]
    ])('„Beenden“ im Tray, %s (KERN33-6)', async (_what, display, asked) => {
      const tray = fakeAppTray()
      const { app, emit, spy, dialog } = await working(false, undefined, fakeShell({ display }), tray)
      // Der Tray kommt mit dem ersten Fenster; ohne Anzeige gibt es keins, dann verlangt es `activate`.
      emit(display ? 'second-instance' : 'activate', 'app')
      vi.useFakeTimers()
      try {
        vi.mocked(dialog.message).mockResolvedValue(1)
        tray.actions?.quit()
        // Die Seite antwortet nicht auf die Frage nach ihren Änderungen: Dann fragt das System.
        await vi.advanceTimersByTimeAsync(QUESTION_TIMEOUT_MS)
        expect(tray.created).toBe(1)
        expect(dialog.message).toHaveBeenCalledTimes(asked)
        expect(spy.quit).toHaveBeenCalledOnce()
        // Danach bleibt ein Dialog ohne Fenster wieder zu.
        await host.windowParts.at(-1)?.dialog.message(null, { kind: 'question', message: '?', buttons: ['Ja', 'Nein'] })
        expect(dialog.message).toHaveBeenCalledTimes(asked)
      } finally {
        vi.useRealTimers()
      }
      app.dispose()
    })

    it.each([
      ['zu sehen', false],
      ['minimiert (STATUS-4)', true]
    ])('bleibt alles beim Alten, wenn ein Fenster offen ist, %s: Der Ablauf fragt', async (_how, minimized) => {
      const { app, emit, events } = await working(true)
      started.minimized = minimized
      const event = { preventDefault: vi.fn() }
      emit('before-quit', event)
      expect(event.preventDefault).toHaveBeenCalledOnce()
      await settle()
      expect(events).toEqual([])
      app.dispose()
    })
  })

  it('gibt allen Teilen Dialoge, die nur mit einem offenen Fenster aufgehen, auch einem minimierten (STATUS-4)', async () => {
    const given = parts()
    const { app } = serve(given)
    await settle()
    const dialog = host.windowParts[0]?.dialog
    const question = { kind: 'question' as const, message: '?', buttons: ['Ja', 'Nein'], cancelId: 1 }
    started.visible = false
    expect(await dialog?.message(null, question)).toBe(1)
    expect(given.system.dialog.message).not.toHaveBeenCalled()
    started.visible = true
    expect(await dialog?.message(null, question)).toBe(0)
    expect(given.system.dialog.message).toHaveBeenCalledOnce()
    started.minimized = true
    expect(await dialog?.message(null, question)).toBe(0)
    expect(given.system.dialog.message).toHaveBeenCalledTimes(2)
    app.dispose()
  })

  it('fordert die Einzelinstanz an, während kein anderer Start dran ist', async () => {
    const shell = fakeShell()
    const steps: string[] = []
    const { app } = serve(
      {
        startTurn(userData, run) {
          steps.push(userData, `vorher ${shell.spy.requestSingleInstance.mock.calls.length}`)
          const got = run()
          steps.push(`nachher ${shell.spy.requestSingleInstance.mock.calls.length}`)
          return got
        }
      },
      shell
    )
    await settle()
    expect(steps).toEqual([run.folder, 'vorher 0', 'nachher 1'])
    app.dispose()
  })

  describe('ein zweiter Start im selben Profil', () => {
    it.each([
      ['app', true, true],
      [undefined, true, true],
      ['serve', true, false],
      ['app', false, false]
    ] as const)('als %s, mit Anzeige %s: Fenster %s', async (start, display, opens) => {
      const { app, emit } = serve({}, fakeShell({ display }))
      await settle()
      emit('second-instance', start)
      expect(started.order.includes('fenster.nachVorn')).toBe(opens)
      app.dispose()
    })

    it('ohne Anzeige steht das in der Datei der Tür, damit der zweite Start es sagen kann', async () => {
      const agentDoorHost = vi.fn(() => memoryAgentDoor().host)
      const { app } = serve({ agentDoorHost }, fakeShell({ display: false }))
      await settle()
      expect(agentDoorHost).toHaveBeenCalledWith(expect.anything(), 'linux', true)
      app.dispose()
    })
  })

  it('minimap stop an der Tür beendet ihn geordnet: erst die Antwort, dann ist die Tür zu', async () => {
    const door = memoryAgentDoor()
    const { spy, registered } = serve({ agentDoorHost: () => door.host })
    await settle()
    expect(await door.client.ask(doorStopRequest())).toMatchObject({ reply: { ok: true, result: { stopping: true } } })
    await settle()
    expect(spy.quit).toHaveBeenCalledOnce()
    expect(spy.exit).not.toHaveBeenCalled()
    expect(door.isOpen()).toBe(false)
    expect(registered().ipc).toBe(0)
  })

  it.each(['line', 'signal', 'door', 'end'] as const)(
    'hält ihn ein offenes Fenster, endet er nicht (%s)',
    async (way) => {
      const door = memoryAgentDoor()
      const { app, on, events, spy } = serve({ agentDoorHost: () => door.host })
      await settle()
      events.length = 0
      started.visible = true
      if (way === 'door')
        expect(await door.client.ask(doorStopRequest())).toMatchObject({ reply: { ok: false, reason: 'window-open' } })
      else on[way]('stop')
      await settle()
      expect(spy.quit).not.toHaveBeenCalled()
      expect(events).toEqual(way === 'line' || way === 'signal' ? [{ event: 'busy', reason: 'window-open' }] : [])
      app.dispose()
    }
  )

  describe('wenn Fenster kommen und gehen', () => {
    it.each(['linux', 'win32', 'darwin'] as const)('%s: Nach dem letzten Fenster läuft er weiter (E18)', async (id) => {
      const tray = fakeAppTray({ available: false })
      const { app, emit, spy } = serve({ ...parts(id), appTray: tray.port })
      await settle()
      emit('second-instance', 'app')
      expect(spy.showInDock).toHaveBeenLastCalledWith(true)
      emit('window-all-closed')
      await settle()
      expect(spy.quit).not.toHaveBeenCalled()
      expect(spy.showInDock).toHaveBeenLastCalledWith(false)
      app.dispose()
    })

    it('der Tray kommt mit dem ersten Fenster, einmal, und endet mit dem Kern', async () => {
      const tray = fakeAppTray()
      const { app, emit } = serve({ appTray: tray.port })
      await settle()
      expect(tray.created).toBe(0)
      emit('second-instance', 'app')
      emit('second-instance', 'app')
      expect(tray.created).toBe(1)
      app.dispose()
      expect(tray.disposed).toBe(1)
    })

    it('activate (macOS) öffnet erst nach „bereit“ ein Fenster', async () => {
      const opening = deferred<AgentDoorListener>()
      const { app, emit } = serve({
        ...parts('darwin'),
        agentDoorHost: () => ({ address: 'spät', open: () => opening.promise })
      })
      await settle()
      emit('activate')
      expect(started.order).not.toContain('fenster.start')
      opening.resolve({ address: 'spät', dispose: () => {} })
      await settle()
      emit('activate')
      expect(started.order).toContain('fenster.start')
      app.dispose()
    })
  })

  it('bleibt die Tür zu, nennt er den Grund und endet', async () => {
    const door = memoryAgentDoor()
    door.failOpen = 'file-failed'
    const { events, spy } = serve({ agentDoorHost: () => door.host })
    await settle()
    expect(events).toEqual([{ event: 'closed', reason: 'file-failed' }])
    expect(spy.quit).toHaveBeenCalledOnce()
  })

  it('sagt, wenn der Server minimap in den Einstellungen aus ist, und ändert das nicht', async () => {
    writeFileSync(join(run.folder, 'settings.json'), JSON.stringify({ mcpServerMinimap: false }))
    const { app, events } = serve()
    await settle()
    expect(events).toEqual([{ event: 'ready', server: 'off', files: filesOf(run.folder) }])
    app.dispose()
  })

  it('scheitert der Start, endet er mit 1, ohne einen Dialog zu zeigen', async () => {
    const { shell, spy } = fakeShell()
    const given = parts()
    const cli = channel()
    const broken = {
      ...given,
      menu: () => {
        throw new Error('Menü kaputt')
      }
    }
    serveCore(broken, shell, cli.port)
    await settle()
    expect(spy.exit).toHaveBeenCalledWith(1)
    expect(given.system.dialog.fatal).not.toHaveBeenCalled()
    expect(cli.events).toEqual([])
  })

  it('hält schon jemand die Einzelinstanz, endet er still; die CLI fragt dann die Tür', () => {
    const { events, spy } = serve({}, fakeShell({ single: false }))
    expect(spy.exit).toHaveBeenCalledWith(0)
    expect(events).toEqual([])
  })
})
