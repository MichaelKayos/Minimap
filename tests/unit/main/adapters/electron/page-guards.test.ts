import { describe, expect, it } from 'vitest'
import { denyWindowOpen, mayNavigate } from '../../../../../src/main/adapters/electron/page-guards'

describe('Fenster bleiben bei der App', () => {
  it('lässt die Seite sich selbst neu laden, aber nirgends sonst hin', () => {
    const page = 'file:///C:/Programme/Minimap/resources/app.asar/out/renderer/index.html'
    expect(mayNavigate(page, page)).toBe(true)
    // Eine abgelegte Datei, ein Link aus der Vorschau, eine andere Seite der App.
    expect(mayNavigate('file:///C:/Users/x/Bild.png', page)).toBe(false)
    expect(mayNavigate('https://example.com/', page)).toBe(false)
    expect(mayNavigate(`${page}?anders`, page)).toBe(false)
    expect(mayNavigate(`${page}#teil`, page)).toBe(false)
    expect(mayNavigate('http://localhost:5173/', 'http://localhost:5173/')).toBe(true)
  })

  it('öffnet nie ein neues Fenster der App', () => {
    expect(denyWindowOpen()).toEqual({ action: 'deny' })
  })
})
