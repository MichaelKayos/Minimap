/**
 * Die Nutzer-Erweiterungen im Fenster (erweiterungen/10, Q17): Befehl, Seite und Einstellung erscheinen aus dem
 * Manifest; das Bündel lädt erst beim ersten Gebrauch, über das eigene Protokoll. Aus dem Ordner lädt bis zur
 * Vertrauensfrage (11) nichts. Ein Bündel, das nicht lädt, steht danach als fehlgeschlagen mit Grund.
 */
import { createPinia, setActivePinia } from 'pinia'
import * as v from 'valibot'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AbsolutePath } from '@src/shared/brands'
import { contract } from '@src/shared/contract'
import type { PayloadOf } from '@src/shared/contract/events'
import { extensionId } from '@src/shared/contract/events/extension-switch'
import type { ExtensionContext } from '@src/shared/extension-api/api'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useUserExtensionsStore } from '@src/renderer/src/stores/user-extensions'
import { fakeApi } from '../../../api-module'

const loadBundle = vi.hoisted(() => vi.fn<(url: string) => Promise<unknown>>())
vi.mock('@src/renderer/src/extensions/load-bundle', () => ({ loadBundle }))

const manifest = (id: string) => ({
  id,
  name: id,
  version: '1.0.0',
  minAppVersion: '0.1.0',
  renderer: 'dist/renderer.js',
  contributes: { commands: { zaehlen: { title: 'count' } }, pages: { uebersicht: { title: 'overview' } } },
  settings: { nurOffen: { type: 'boolean', default: true, title: 'openOnly' } },
  messages: { en: { count: 'Count', overview: 'Overview', openOnly: 'Open only' }, de: { count: 'Zählen' } }
})

const page = { render: () => null }
const zaehlen = vi.fn()

beforeEach(() => {
  setActivePinia(createPinia())
  loadBundle.mockReset()
  zaehlen.mockReset()
  const api = fakeApi()
  api.answer(contract.userExtensions.list, () => [
    { id: 'zaehler', place: 'user', state: { kind: 'ready' }, manifest: manifest('zaehler') },
    { id: 'team', place: 'folder', state: { kind: 'untrusted' }, manifest: manifest('team') }
  ])
  api.answer(contract.extensionApi.settings, () => ({ app: { nurOffen: false }, folder: {} }))
})

describe('useUserExtensionsStore (erweiterungen/10)', () => {
  it('Befehl und Seite erscheinen aus dem Manifest, ohne Code zu laden; aus dem Ordner keine', async () => {
    const store = useUserExtensionsStore()
    await store.load()
    expect(store.actions('de').map(({ id, title }) => ({ id, title }))).toEqual([
      { id: 'zaehler.zaehlen', title: 'Zählen' },
      { id: 'zaehler.uebersicht', title: 'Overview' }
    ])
    expect(store.pageTitle('zaehler.uebersicht')).toEqual({ text: 'Overview', lang: 'en' })
    expect(loadBundle).not.toHaveBeenCalled()
  })

  it('die Einstellung kommt mit gespeichertem Wert in die Liste', async () => {
    const store = useUserExtensionsStore()
    await store.load()
    expect(store.entries('de')[0]?.settings).toEqual([
      { key: 'nurOffen', label: { en: 'Open only' }, kind: 'boolean', value: false }
    ])
  })

  it('der Befehl lädt das Bündel beim ersten Gebrauch über minimap-extension, einmal', async () => {
    loadBundle.mockResolvedValue({ default: { commands: { zaehlen }, pages: { uebersicht: page } } })
    const store = useUserExtensionsStore()
    await store.load()
    expect(await store.run('zaehler', 'zaehlen')).toEqual({ ran: true })
    expect(await store.page('zaehler.uebersicht')).toMatchObject({ component: page })
    expect(loadBundle).toHaveBeenCalledOnce()
    expect(loadBundle).toHaveBeenCalledWith('minimap-extension://zaehler/dist/renderer.js')
    expect(zaehlen).toHaveBeenCalledOnce()
  })

  it('eine Seite, die das Manifest nicht nennt, fragt das Bündel: unknown-page (wie vor erweiterungen/25)', async () => {
    loadBundle.mockResolvedValue({ default: { commands: { zaehlen }, pages: { uebersicht: page } } })
    const store = useUserExtensionsStore()
    await store.load()
    expect(await store.page('zaehler.gibt-es-nicht')).toEqual({ reason: 'unknown-page' })
    expect(await store.page('fremd.uebersicht')).toEqual({ reason: 'not-running' })
  })

  it('vor dem ersten Bündel liegen vue, pinia und die API des Fensters bereit (Q14)', async () => {
    const vue = await import('vue')
    loadBundle.mockImplementation(async () => {
      const shared = (globalThis as unknown as Record<symbol, Record<string, Record<string, unknown>>>)[
        Symbol.for('minimap.shared')
      ]
      expect(shared?.['vue']?.['ref']).toBe(vue.ref)
      expect(typeof shared?.['@minimap/extension-api']?.['defineExtension']).toBe('function')
      return { default: { commands: { zaehlen } } }
    })
    const store = useUserExtensionsStore()
    await store.load()
    expect(await store.run('zaehler', 'zaehlen')).toEqual({ ran: true })
  })

  it('commands.run startet einen eigenen Befehl über das Bündel, einen fremden nicht', async () => {
    const results: unknown[] = []
    const zweiter = vi.fn()
    loadBundle.mockResolvedValue({
      default: {
        commands: {
          zaehlen: async ({ api: own }: ExtensionContext) => {
            results.push(await own.commands.run('zaehler.zweiter'), await own.commands.run('team.zaehlen'))
          },
          zweiter
        }
      }
    })
    const store = useUserExtensionsStore()
    await store.load()
    expect(await store.run('zaehler', 'zaehlen')).toEqual({ ran: true })
    expect(zweiter).toHaveBeenCalledOnce()
    expect(results).toEqual([{ ran: true }, { reason: 'unknown-command' }])
  })

  it('aus dem Ordner und abgeschaltet startet nichts', async () => {
    const store = useUserExtensionsStore()
    await store.load()
    expect(await store.run('team', 'zaehlen')).toEqual({ reason: 'not-running' })
    expect(await store.page('team.uebersicht')).toEqual({ reason: 'not-running' })
    useSettingsStore().values = { ...useSettingsStore().values, pluginSwitches: { zaehler: 'off' } }
    expect(await store.run('zaehler', 'zaehlen')).toEqual({ reason: 'not-running' })
    expect(store.actions('de')).toEqual([])
    expect(loadBundle).not.toHaveBeenCalled()
  })

  it('trägt sie die id einer Kern-Erweiterung: name-conflict, keine Beiträge, nichts startet (erweiterungen/25)', async () => {
    fakeApi().answer(contract.userExtensions.list, () => [
      { id: 'inbox', place: 'user', state: { kind: 'ready' }, manifest: manifest('inbox') },
      { id: 'zaehler', place: 'user', state: { kind: 'ready' }, manifest: manifest('zaehler') }
    ])
    const store = useUserExtensionsStore()
    await store.load()
    expect(store.failureOf('inbox')).toBe('name-conflict')
    expect(store.entries('de')[0]?.state).toEqual({ kind: 'failed', reason: 'name-conflict' })
    expect(store.actions('de').map(({ id }) => id)).toEqual(['zaehler.zaehlen', 'zaehler.uebersicht'])
    expect(await store.run('inbox', 'zaehlen')).toEqual({ reason: 'not-running' })
    expect(store.pageFailure('inbox.uebersicht')).toBe('name-conflict')
    expect(loadBundle).not.toHaveBeenCalled()
  })

  it('aus einem vertrauten Ordner lädt das Bündel mit der Umgebung in der Adresse (erweiterungen/11)', async () => {
    fakeApi().answer(contract.userExtensions.list, () => [
      { id: 'team', place: 'folder', state: { kind: 'ready' }, manifest: manifest('team'), scope: 'f1' }
    ])
    loadBundle.mockResolvedValue({ default: { commands: { zaehlen } } })
    const store = useUserExtensionsStore()
    await store.load()
    expect(await store.run('team', 'zaehlen')).toEqual({ ran: true })
    expect(loadBundle).toHaveBeenCalledWith('minimap-extension://team.f1/dist/renderer.js')
  })

  it('ein Bündel, das nicht lädt: fehlgeschlagen mit Grund, die Beiträge verschwinden, die App läuft weiter', async () => {
    loadBundle.mockRejectedValue(new TypeError('Failed to fetch dynamically imported module'))
    const store = useUserExtensionsStore()
    await store.load()
    expect(await store.run('zaehler', 'zaehlen')).toEqual({ reason: 'load-failed' })
    expect(store.entries('de')[0]?.state).toEqual({ kind: 'failed', reason: 'load-failed' })
    expect(store.actions('de')).toEqual([])
  })
})

describe('Erweiterungs-Host und abgesicherter Start im Fenster (erweiterungen/12)', () => {
  const count = { name: 'zaehlen', input: v.object({ von: v.number() }), output: v.number() }

  it('der Renderer-Teil ruft seinen Haupt-Teil über ext.<id>.*; beide Enden prüfen mit denselben Schemas', async () => {
    const answers: unknown[] = []
    loadBundle.mockResolvedValue({
      default: {
        commands: {
          zaehlen: async ({ api: own }: ExtensionContext) => answers.push(await own.ext.call(count, { von: 2 }))
        }
      }
    })
    const api = fakeApi()
    api.answer(contract.userExtensions.call, ({ channel }) =>
      channel === 'ext.zaehler.zaehlen' ? { output: 3 } : { reason: 'unknown-entry' }
    )
    const store = useUserExtensionsStore()
    await store.load()
    expect(await store.run('zaehler', 'zaehlen')).toEqual({ ran: true })
    expect(answers).toEqual([{ output: 3 }])
  })

  it('schaltet der Kern eine ab, steht sie mit Grund in der Liste, ihre Beiträge gehen, ein leiser Hinweis sagt es', async () => {
    const store = useUserExtensionsStore()
    await store.load()
    const release = store.listen()
    // Dieselbe Erweiterung aus dem Ordner eines anderen Fensters betrifft dieses nicht.
    const disabled = (payload: Partial<PayloadOf<'extension.disabled'>>) =>
      fakeApi().emitEvent('extension.disabled', {
        extension: v.parse(extensionId, 'zaehler'),
        kind: 'user',
        reason: 'crashed',
        ...payload
      })
    disabled({ environment: '/anderes-projekt' as AbsolutePath })
    expect(store.entries('de')[0]?.state).toEqual({ kind: 'on' })
    // Aus der Liste abgeschaltet ist kein Fehlschlag (architecture/135).
    disabled({ reason: 'switched-off' })
    expect(store.entries('de')[0]?.state).toEqual({ kind: 'on' })
    disabled({})
    release()
    expect(fakeApi().listeners('extension.disabled')).toBe(0)
    expect(store.entries('de')[0]?.state).toEqual({ kind: 'failed', reason: 'crashed' })
    expect(store.actions('de')).toEqual([])
    expect(useNoticesStore().items.map(({ text }) => text)).toEqual(['„zaehler“ ist abgestürzt und wurde abgeschaltet'])
  })

  it('im abgesicherten Start: Zustand safe-mode, nichts läuft, der Hinweis kommt einmal', async () => {
    const api = fakeApi()
    api.answer(contract.userExtensions.list, () => [
      { id: 'zaehler', place: 'user', state: { kind: 'safe-mode' }, manifest: manifest('zaehler') }
    ])
    api.answer(contract.userExtensions.mode, () => ({ safeMode: true, announce: true }))
    const store = useUserExtensionsStore()
    await store.loadMode()
    await store.load()
    expect(store.safeMode).toBe(true)
    expect(store.entries('de')[0]?.state).toEqual({ kind: 'safe-mode' })
    expect(await store.run('zaehler', 'zaehlen')).toEqual({ reason: 'not-running' })
    expect(useNoticesStore().items.map(({ text }) => text)).toEqual(['Gestartet ohne Erweiterungen von Nutzern'])
  })
})
