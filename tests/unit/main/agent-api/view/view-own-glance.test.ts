/**
 * Der Blick auf das eigene Fenster für den Verweis „Bild“ im Composer (agenten-zugriff/11): dieselbe Aufnahme wie
 * `view.capture`, ohne Tor, als `data:`-URL; verborgen oder ohne Stand ein Grund, ohne die Aufnahme zu fragen.
 */
import { describe, expect, it } from 'vitest'
import { ownWindowGlance } from '@src/main/agent-api'
import { pngSize } from '@src/main/adapters/electron/guest-cdp'
import type { ViewReport } from '@src/shared/agent-api/view'
import { absolutePath } from '@src/shared/brands'
import { fakeViewWindows } from '@tests/fakes/views'
import { fakeWindowCapture } from '@tests/fakes/window-capture'

const U = absolutePath('/u')
const file: ViewReport = { subject: { kind: 'file', entry: 'src/a.ts', line: 3 }, included: true }

function setup() {
  const view = fakeViewWindows()
  const shots = fakeWindowCapture({ 1: { width: 1200, height: 800, scale: 1 } })
  return { ...view, ...shots, glance: ownWindowGlance({ views: view.views, capture: shots.capture }) }
}

describe('ownWindowGlance (agenten-zugriff/11)', () => {
  it('das sichtbare Fenster der Verbindung: ein PNG als data:-URL in seiner Größe', async () => {
    const { views, open, glance, shots } = setup()
    const page = open(1, U)
    views.changed(page, file)
    const shot = await glance(page.id)
    expect(shots).toEqual([1])
    if (!('value' in shot)) throw new Error('kein Blick')
    expect(shot.value.startsWith('data:image/png;base64,')).toBe(true)
    const png = new Uint8Array(Buffer.from(shot.value.slice('data:image/png;base64,'.length), 'base64'))
    expect(pngSize(png)).toEqual({ width: 1200, height: 800 })
  })

  it('minimiert: window-hidden ohne Aufnahme; ohne Stand des Fensters no-window', async () => {
    const { views, open, glance, shots } = setup()
    const page = open(1, U, { minimized: true })
    views.changed(page, file)
    await expect(glance(page.id)).resolves.toEqual({ reason: 'window-hidden' })
    await expect(glance('unbekannt')).resolves.toEqual({ reason: 'no-window' })
    expect(shots).toEqual([])
  })
})
