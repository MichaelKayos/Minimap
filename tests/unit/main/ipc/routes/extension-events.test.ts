/**
 * Der Katalog eigener Ereignisse aus Lader, Aufsicht über den Host und dem Schalter `disabledPlugins`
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
    id === 'team' && environment === folder ? team : undefined
  )
  const settings = createSettings({
    appData: fakeAppData(),
    broadcast: vi.fn(),
    log: { error: vi.fn(), info: vi.fn() }
  })
  settings.set('disabledPlugins', disabled)
  const part: MainPart = { key: 'zaehler', id: 'zaehler', manifest: zaehler, code: '' }
  const catalog = extensionEventsOf(
    {
      userExtensions: { readyManifests: () => [zaehler, team], manifestOf },
      extensionHost: {
        parts: async () => [part],
        failures: () => new Map(failed.map((id) => [id, 'crashed' as const])),
        safeMode
      },
      settings,
      ownEvents: { publishOwn: () => ({ id: eventIdOf('b', 1) }) }
    },
    { environmentOf: (page) => (page.id === window.id ? ({ path: folder } as OpenEnvironment) : null) }
  )
  return { catalog, manifestOf }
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
