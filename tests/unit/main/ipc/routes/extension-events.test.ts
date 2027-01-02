import { jsonSettings } from '@src/main/adapters/app-data/settings'
/**
 * Der Katalog eigener Ereignisse aus Lader, Aufsicht über den Host und dem Schalter `pluginSwitches`
 * (erweiterungen/16): Ob eine Erweiterung für einen Absender läuft, entscheidet beim Host die Menge seiner Haupt-Teile,
 * beim Fenster die Instanz seines Ordners. Abgeschaltet, von der Aufsicht abgeschaltet oder im abgesicherten Start läuft
 * sie für niemanden; eine Verbindung ohne Fenster und ohne Host bekommt nie eins.
 */
import { describe, expect, it, vi } from 'vitest'
import { absolutePath, eventIdOf } from '@src/shared/brands'
import { readManifest, type ExtensionManifest } from '@src/shared/extension-api/manifest'
import type { MainPart } from '@src/main/ipc/plugins/user-extensions'
import { extensionEventsOf } from '@src/main/ipc/routes/extension-events'
import type { OpenEnvironment } from '@src/main/ports/window-registry'
import { createSettings } from '@src/main/settings'
import { fakeAppData } from '@tests/fakes/app-data'
import { switchesOff } from '@tests/support/switched-plugins'
import { fakeConnection, fakePage } from '@tests/fakes/connection'

function manifest(id: string): ExtensionManifest {
  const read = readManifest({
    id,
    name: id,
    version: '1.0.0',
    minAppVersion: '0.1.0',
    events: { gezaehlt: { title: 'counted', payload: {} } },
    messages: { en: { counted: 'Counted' } }
  })
  if ('reason' in read) throw new Error(read.issues.join(', '))
  return read.manifest
}

const zaehler = manifest('zaehler')
const team = manifest('team')
const folder = absolutePath('/projekte/a')

interface Setup {
  disabled?: string[]
  failed?: string[]
  safeMode?: boolean
}

function setup({ disabled = [], failed = [], safeMode = false }: Setup = {}) {
  const manifestOf = vi.fn((id: string, environment?: string) =>
    id === 'team' && environment === folder ? team : id === 'zaehler' ? zaehler : undefined
  )
  const settings = createSettings({
    store: jsonSettings(fakeAppData()),
    broadcast: vi.fn(),
    log: { error: vi.fn(), info: vi.fn() }
  })
  settings.set('pluginSwitches', switchesOff(disabled))
  const part: MainPart = { key: 'zaehler', id: 'zaehler', manifest: zaehler, code: '' }
  const publishOwn = vi.fn(() => ({ id: eventIdOf('b', 1) }))
  const catalog = extensionEventsOf(
    {
      userExtensions: {
        keyOf: (id, env) => (id === 'zaehler' ? id : env === folder ? 'team.1' : undefined),
        environmentOf: (key) => (key === 'team.1' ? folder : undefined),
        manifestOf,
        shownManifests: (env) => (env === folder ? [zaehler, team] : [zaehler])
      },
      extensionHost: {
        parts: async () => [part],
        failures: () => new Map(failed.map((id) => [id, 'crashed' as const])),
        safeMode
      },
      settings,
      ownEvents: { publishOwn }
    },
    { environmentOf: (page) => (page.id === window.id ? ({ path: folder } as OpenEnvironment) : null) }
  )
  return { catalog, manifestOf, publishOwn, settings }
}

const host = fakeConnection('extension-host-1', 'extension-host')
const local = fakeConnection('local-1', 'local')
const window = fakePage(1)

const send = (id: string) => ({ extension: id, name: `ext.${id}.gezaehlt`, payload: {} })

describe('Für wen eine Erweiterung läuft (erweiterungen/16)', () => {
  it('beim Host nur mit einem Haupt-Teil, beim Fenster nur für die Instanz seines Ordners', async () => {
    const { catalog, manifestOf } = setup()

    expect(await catalog.publish(host, send('zaehler'))).toEqual({ id: eventIdOf('b', 1) })
    expect(await catalog.publish(host, send('team'))).toEqual({ reason: 'not-running' })
    expect(await catalog.publish(window, send('team'))).toEqual({ id: eventIdOf('b', 1) })
    expect(manifestOf).toHaveBeenLastCalledWith('team', folder)
    expect(await catalog.publish(fakePage(2), send('team'))).toEqual({ reason: 'not-running' })
  })

  it('bindet Fensterereignisse an den Ordner und prüft Abschalten und Instanzfehler', async () => {
    const { catalog, publishOwn, settings } = setup()
    await catalog.publish(window, send('team'))
    expect(publishOwn).toHaveBeenCalledWith('ext.team.gezaehlt', {}, { version: 1, environment: folder })
    const event = { name: 'ext.team.gezaehlt', id: eventIdOf('b', 1), at: 1, payload: {} }
    expect(catalog.accepts(event)).toBe(false)
    const scoped = { ...event, origin: { version: 1 as const, environment: folder } }
    expect(catalog.accepts(scoped)).toBe(true)
    settings.set('pluginSwitches', switchesOff(['team']))
    expect(catalog.accepts(scoped)).toBe(false)
    expect(await setup({ failed: ['team.1'] }).catalog.publish(window, send('team'))).toEqual({ reason: 'not-running' })
    await catalog.publish(host, send('zaehler'))
    expect(publishOwn).toHaveBeenLastCalledWith('ext.zaehler.gezaehlt', {}, { version: 1, environment: null })
  })

  it('nennt je Umgebung die laufenden, nie die eines anderen Projekts (agenten-zugriff/79)', () => {
    const shown = (given: Setup, environment = folder) =>
      setup(given)
        .catalog.manifests(environment)
        .map(({ id }) => id)
    expect(shown({})).toEqual(['zaehler', 'team'])
    expect(shown({}, absolutePath('/projekte/b'))).toEqual(['zaehler'])
    expect(shown({ disabled: ['zaehler'] })).toEqual(['team'])
    expect(shown({ failed: ['team.1'] })).toEqual(['zaehler'])
    expect(shown({ safeMode: true })).toEqual([])
  })

  it('eine Verbindung ohne Fenster und ohne Host bekommt nie eins', async () => {
    expect(await setup().catalog.publish(local, send('zaehler'))).toEqual({ reason: 'not-running' })
  })

  it('abgeschaltet, von der Aufsicht abgeschaltet oder im abgesicherten Start läuft sie für niemanden', async () => {
    for (const parts of [{ disabled: ['zaehler'] }, { failed: ['zaehler'] }, { safeMode: true }]) {
      const { catalog } = setup(parts)
      expect(await catalog.publish(host, send('zaehler'))).toEqual({ reason: 'not-running' })
      expect(catalog.accepts({ name: 'ext.zaehler.gezaehlt', id: eventIdOf('b', 1), at: 1, payload: {} })).toBe(false)
    }
  })
})
