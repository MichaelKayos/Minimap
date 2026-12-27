/**
 * Was das App-Menü von den Nutzer-Erweiterungen liest (erweiterungen/28): die bereiten Manifeste für ein Fenster
 * (`shownManifests`, Nutzerdaten vor Ordner) und ein Zeichen nach jeder Lesung und jedem Vergessen (`onChanged`).
 */
import { jsonExtensions } from '@src/main/adapters/app-data/extension-profile'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createUserExtensions } from '@src/main/ipc/plugins/user-extensions'
import { fakeAppData } from '@tests/fakes/app-data'

const places = resolve('fixtures/erweiterungen/orte')
const folder = absolutePath(resolve(places, 'ordner'))

const loader = () =>
  createUserExtensions({
    files: environmentFiles,
    userFolder: absolutePath(resolve(places, 'nutzerdaten')),
    appVersion: '0.1.0',
    reserved: ['inbox', 'canvas'],
    data: jsonExtensions(fakeAppData(), { error: () => {} })
  })

describe('shownManifests und onChanged (erweiterungen/28)', () => {
  it('vor der ersten Lesung keine; danach die bereiten der Nutzerdaten, nicht vertraute des Ordners fehlen', async () => {
    const extensions = loader()
    expect(extensions.shownManifests(folder)).toEqual([])
    await extensions.list(folder)
    expect(extensions.shownManifests(folder).map(({ id }) => id)).toEqual(['doppelt', 'zaehler'])
    expect(extensions.shownManifests().map(({ id }) => id)).toEqual(['doppelt', 'zaehler'])
  })

  it('meldet das Ende jeder Lesung und das Vergessen eines Ordners; abgemeldet nicht mehr', async () => {
    const extensions = loader()
    const listener = vi.fn()
    const stop = extensions.onChanged(listener)
    await extensions.list(folder)
    expect(listener).toHaveBeenCalledTimes(1)
    extensions.release(folder)
    expect(listener).toHaveBeenCalledTimes(2)
    stop()
    await extensions.list()
    expect(listener).toHaveBeenCalledTimes(2)
  })
})
