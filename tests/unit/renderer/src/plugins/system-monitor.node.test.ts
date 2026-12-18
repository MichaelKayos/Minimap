import { describe, expect, it } from 'vitest'
import { pluginPages } from '@src/renderer/src/plugins'
import { systemMonitorRenderer } from '@src/renderer/src/plugins/system-monitor'

describe('Renderer-Teil des Systemmonitors (erweiterungen/04)', () => {
  it('seine Seite ist gleich geladen, so bekommt ihre Überschrift beim Öffnen den Fokus', () => {
    const monitor = pluginPages.find(([kind]) => kind === 'monitor')?.[1]
    expect(monitor).toBe(systemMonitorRenderer.pages.monitor)
    expect(monitor && 'component' in monitor).toBe(true)
  })

  it('hat einen Handler für seinen Befehl ans Fenster', () => {
    expect(Object.keys(systemMonitorRenderer.commands)).toEqual(['system-monitor'])
  })
})
