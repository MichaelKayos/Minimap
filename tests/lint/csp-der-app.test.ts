// Die Content-Security-Policy der Oberfläche (src/renderer/index.html). Jede Änderung ist eine
// Entscheidung: Für die HTML-Vorschau kam nur `frame-src minimap-preview: http: https:` dazu
// (html-vorschau, Entscheidung des Nutzers, 9. Dezember 2026), für die Renderer-Bündel der Nutzer-Erweiterungen
// `script-src 'self' minimap-extension:` (erweiterungen/10, Abnahmekriterium „unter der CSP des Fensters“).
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const page = readFileSync(new URL('../../src/renderer/index.html', import.meta.url), 'utf8')
const csp = /http-equiv="Content-Security-Policy"\s+content="([^"]*)"/.exec(page)?.[1]

describe('CSP der App', () => {
  it('ist genau diese', () => {
    expect(csp).toBe(
      "default-src 'self'; script-src 'self' minimap-extension:; style-src 'self' 'unsafe-inline'; img-src 'self' blob: minimap-image:; object-src 'none'; frame-src minimap-preview: http: https:; form-action 'none'; base-uri 'none'"
    )
  })
})
