import { describe, expect, it, vi } from 'vitest'
import * as v from 'valibot'
import type { ExtensionApi, ExtensionModule } from '@src/shared/extension-api/api'
import { lazyExtension } from '@src/shared/extension-api/lazy'

const api = () => ({ id: 'probe', logger: { error: vi.fn() } }) as unknown as ExtensionApi

describe('Code startet beim ersten Gebrauch, mit Kontextobjekt (erweiterungen/09, Q17)', () => {
  it('lädt nichts, bis ein Befehl läuft; dann einmal activate und der Handler mit demselben Kontext', async () => {
    const activate = vi.fn()
    const hello = vi.fn()
    const load = vi.fn(async () => ({ default: { activate, commands: { hello } } satisfies ExtensionModule }))
    const extension = lazyExtension(load, api())
    expect(load).not.toHaveBeenCalled()
    expect(extension.loaded).toBe(false)
    expect(await extension.run('hello')).toEqual({ ran: true })
    expect(await extension.run('hello')).toEqual({ ran: true })
    expect(load).toHaveBeenCalledTimes(1)
    expect(activate).toHaveBeenCalledTimes(1)
    expect(hello).toHaveBeenCalledTimes(2)
    expect(hello.mock.calls[0]?.[0]).toBe(activate.mock.calls[0]?.[0])
    expect(extension.loaded).toBe(true)
  })

  it('ein Bündel, das nicht lädt oder keine Erweiterung ist, ist load-failed', async () => {
    const broken = lazyExtension(async () => Promise.reject(new SyntaxError('kaputt')), api())
    expect(await broken.run('hello')).toEqual({ reason: 'load-failed' })
    const wrong = lazyExtension(async () => ({ default: 42 }), api())
    expect(await wrong.run('hello')).toEqual({ reason: 'load-failed' })
    const failing = lazyExtension(async () => ({ activate: () => Promise.reject(new Error('x')) }), api())
    expect(await failing.run('hello')).toEqual({ reason: 'load-failed' })
  })

  it('ein unbekannter Befehl und ein Handler, der wirft, sind Gründe, keine Ausnahmen', async () => {
    const own = api()
    const extension = lazyExtension(async () => ({ commands: { boom: () => Promise.reject(new TypeError('x')) } }), own)
    expect(await extension.run('fehlt')).toEqual({ reason: 'unknown-command' })
    expect(await extension.run('boom')).toEqual({ reason: 'failed' })
    expect(own.logger.error).toHaveBeenCalledWith('Befehl boom gescheitert: TypeError')
  })

  it('abschalten gibt frei, was own bekam (das Jüngste zuerst), dann deactivate; danach läuft nichts mehr', async () => {
    const order: string[] = []
    const extension = lazyExtension(
      async () => ({
        activate: ({ own }: { own(dispose: () => void): void }) => {
          own(() => order.push('erstes'))
          own(() => order.push('zweites'))
        },
        commands: { hello: () => undefined },
        deactivate: () => void order.push('deactivate')
      }),
      api()
    )
    await extension.run('hello')
    extension.dispose()
    expect(order).toEqual(['zweites', 'erstes', 'deactivate'])
    expect(await extension.run('hello')).toEqual({ reason: 'disposed' })
  })

  it('eine Seite lädt das Bündel beim ersten Öffnen und gibt ihre Komponente mit dem Kontext (erweiterungen/10)', async () => {
    const activate = vi.fn()
    const page = { render: () => null }
    const load = vi.fn(async () => ({ default: { activate, pages: { uebersicht: page } } satisfies ExtensionModule }))
    const extension = lazyExtension(load, api())
    expect(load).not.toHaveBeenCalled()
    const shown = await extension.page('uebersicht')
    expect(shown).toEqual({ component: page, context: activate.mock.calls[0]?.[0] })
    expect(await extension.page('fehlt')).toEqual({ reason: 'unknown-page' })
    expect(load).toHaveBeenCalledTimes(1)
    extension.dispose()
    expect(await extension.page('uebersicht')).toEqual({ reason: 'disposed' })
  })

  it('eine Seite eines Bündels, das nicht lädt, ist load-failed', async () => {
    const broken = lazyExtension(async () => Promise.reject(new SyntaxError('kaputt')), api())
    expect(await broken.page('uebersicht')).toEqual({ reason: 'load-failed' })
  })

  it('ein Teil der Art capabilities lädt beim ersten Gebrauch, einmal; ein fehlender ist unknown-part (erweiterungen/26)', async () => {
    const directory = { profiles: () => ({ value: [] }) }
    const load = vi.fn(async () => ({ default: { capabilities: { 'agent-directory': directory } } }))
    const extension = lazyExtension(load, api())
    expect(load).not.toHaveBeenCalled()
    expect(await extension.part('capabilities', 'agent-directory')).toMatchObject({ impl: directory })
    expect(await extension.part('capabilities', 'worktree-view')).toEqual({ reason: 'unknown-part' })
    expect(await extension.part('capabilities', 'toString')).toEqual({ reason: 'unknown-part' })
    expect(load).toHaveBeenCalledTimes(1)
    const broken = lazyExtension(async () => Promise.reject(new SyntaxError('kaputt')), api())
    expect(await broken.part('capabilities', 'agent-directory')).toEqual({ reason: 'load-failed' })
    extension.dispose()
    expect(await extension.part('capabilities', 'agent-directory')).toEqual({ reason: 'disposed' })
  })
})

describe('Haupt-Teil im Erweiterungs-Host: Start und eigener Vertrag (erweiterungen/12, Q20)', () => {
  const count = { name: 'zaehlen', input: v.object({ von: v.number() }), output: v.number() }

  it('activate startet die Erweiterung ohne Befehl; ein Bündel, das nicht lädt, ist load-failed', async () => {
    const activate = vi.fn()
    const extension = lazyExtension(async () => ({ default: { activate } }), api())
    expect(await extension.activate()).toEqual({ ready: true })
    expect(activate).toHaveBeenCalledTimes(1)
    expect(await lazyExtension(async () => ({ default: 42 }), api()).activate()).toEqual({ reason: 'load-failed' })
  })

  it('ein Aufruf prüft Eingabe und Ausgabe mit den Schemas des Bündels, beide Seiten mit denselben', async () => {
    const handlers = { zaehlen: vi.fn(({ von }: { von: number }) => von + 1) }
    const extension = lazyExtension(async () => ({ default: { contract: [count], handlers } }), api())
    expect(await extension.handle('zaehlen', { von: 2 })).toEqual({ output: 3 })
    expect(await extension.handle('zaehlen', { von: 'zwei' })).toEqual({ reason: 'invalid-input' })
    expect(handlers.zaehlen).toHaveBeenCalledTimes(1)
    expect(await extension.handle('fehlt', {})).toEqual({ reason: 'unknown-entry' })
  })

  it('eine Ausgabe, die nicht passt, und ein Handler, der wirft, sind Gründe', async () => {
    const own = api()
    const extension = lazyExtension(
      async () => ({
        contract: [count, { ...count, name: 'kaputt' }],
        handlers: { zaehlen: () => 'drei', kaputt: () => Promise.reject(new RangeError('x')) }
      }),
      own
    )
    expect(await extension.handle('zaehlen', { von: 1 })).toEqual({ reason: 'invalid-output' })
    expect(await extension.handle('kaputt', { von: 1 })).toEqual({ reason: 'failed' })
    expect(own.logger.error).toHaveBeenCalledWith('Aufruf kaputt gescheitert: RangeError')
  })
})

describe('Abschalten während activate (erweiterungen/12)', () => {
  it('was activate nach dem Abschalten anmeldet, endet sofort; deactivate läuft einmal', async () => {
    let finish = () => {}
    const unsubscribe = vi.fn()
    const deactivate = vi.fn()
    const extension = lazyExtension(
      async () => ({
        activate: async ({ own }: { own(dispose: () => void): void }) => {
          await new Promise<void>((resolve) => (finish = resolve))
          own(unsubscribe)
        },
        deactivate
      }),
      api()
    )
    const activating = extension.activate()
    await vi.waitFor(() => expect(finish).not.toBe(undefined))
    await Promise.resolve()
    extension.dispose()
    finish()
    expect(await activating).toEqual({ reason: 'disposed' })
    expect(unsubscribe).toHaveBeenCalledOnce()
    expect(deactivate).toHaveBeenCalledOnce()
  })
})

describe('Listen, Zähler und Abschnitt (erweiterungen/29)', () => {
  const requires = { sidebarLists: ['liste'], settingsSection: true }

  it('fehlt im Bündel ein Teil aus dem Manifest, ist es load-failed, gleich welcher Gebrauch lädt; activate lief nicht', async () => {
    const activate = vi.fn()
    const load = async () => ({ default: { activate, commands: { hallo: vi.fn() }, settingsSection: {} } })
    const extension = lazyExtension(load, api(), { requires })
    expect(await extension.part('sidebarLists', 'liste')).toEqual({ reason: 'load-failed' })
    expect(await extension.run('hallo')).toEqual({ reason: 'load-failed' })
    expect(await extension.page('seite')).toEqual({ reason: 'load-failed' })
    expect(activate).not.toHaveBeenCalled()
    const noSection = lazyExtension(async () => ({ sidebarLists: { liste: {} } }), api(), { requires })
    expect(await noSection.run('hallo')).toEqual({ reason: 'load-failed' })
  })

  it('Liste und Abschnitt kommen mit dem Kontextobjekt; onReady meldet das geladene Bündel', async () => {
    const list = { name: 'Liste' }
    const section = { name: 'Abschnitt' }
    const onReady = vi.fn()
    const extension = lazyExtension(async () => ({ sidebarLists: { liste: list }, settingsSection: section }), api(), {
      requires,
      onReady
    })
    expect(onReady).not.toHaveBeenCalled()
    const shown = await extension.part('sidebarLists', 'liste')
    expect(shown).toMatchObject({ impl: list })
    expect(await extension.part('settingsSection', '')).toMatchObject({ impl: section })
    expect(await extension.part('sidebarLists', 'fehlt')).toEqual({ reason: 'unknown-part' })
    expect(onReady).toHaveBeenCalledOnce()
  })

  it('der Zähler ist vor dem Laden undefined; was er wirft, fängt er und meldet es einmal', async () => {
    const own = api()
    let fail = false
    const ribbonCount = {
      liste: () => {
        if (fail) throw new RangeError('x')
        return { needs: 2 }
      }
    }
    const extension = lazyExtension(async () => ({ ribbonCount, sidebarLists: { liste: {} } }), own)
    expect(extension.count('liste')).toBeUndefined()
    await extension.activate()
    expect(extension.count('liste')).toEqual({ needs: 2 })
    expect(extension.count('fehlt')).toBeUndefined()
    fail = true
    expect(extension.count('liste')).toBeUndefined()
    expect(extension.count('liste')).toBeUndefined()
    expect(own.logger.error).toHaveBeenCalledOnce()
    extension.dispose()
    fail = false
    expect(extension.count('liste')).toBeUndefined()
  })
})

describe('Ansichten der Inhaltsarten im Bündel (erweiterungen/24)', () => {
  const view = { component: { render: () => null }, notice: 'unreadable' }

  it('part paneKinds lädt einmal und gibt die Ansicht mit demselben Kontextobjekt wie eine Seite', async () => {
    const load = vi.fn(async () => ({ default: { pages: { seite: {} }, paneKinds: { zaehlung: view } } }))
    const extension = lazyExtension(load, api(), { requires: { missing: () => [] } })
    const part = await extension.part('paneKinds', 'zaehlung')
    const page = await extension.page('seite')
    expect(part).toMatchObject({ impl: view })
    expect('context' in part && 'context' in page && part.context === page.context).toBe(true)
    expect(load).toHaveBeenCalledOnce()
    expect(await extension.part('paneKinds', 'fehlt')).toEqual({ reason: 'unknown-part' })
    extension.dispose()
    expect(await extension.part('paneKinds', 'zaehlung')).toEqual({ reason: 'disposed' })
  })

  it('nennt requires etwas, das fehlt, ist das Bündel load-failed, auch für Befehle; im Protokoll nur die Art', async () => {
    const own = api()
    const hello = vi.fn()
    const extension = lazyExtension(async () => ({ commands: { hello } }), own, {
      requires: { missing: () => ['zaehlung'] }
    })
    expect(await extension.run('hello')).toEqual({ reason: 'load-failed' })
    expect(await extension.part('paneKinds', 'zaehlung')).toEqual({ reason: 'load-failed' })
    expect(hello).not.toHaveBeenCalled()
    expect(own.logger.error).toHaveBeenCalledWith('Laden gescheitert: zaehlung')
  })
})
