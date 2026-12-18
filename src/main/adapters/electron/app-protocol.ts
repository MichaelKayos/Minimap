/**
 * Das eigene Schema der Oberfläche (security/06): Die gebaute Seite lädt über
 * `app://minimap/…` statt über `file://`. Unter `file:` passt `'self'` auf
 * jede Datei des Rechners; unter `app:` nur auf den Ordner der Oberfläche.
 * Ohne Import von Electron, damit es sich prüfen lässt; `windows.ts` meldet
 * das Schema an und liefert die Dateien aus.
 */
import { posix, win32 } from 'node:path'
import { containsPath, type PathPlatform } from '../../../shared/path-containment'

export const APP_SCHEME = 'app'

/** Der Name hinter dem Schema ist fest: Es gibt nur diesen einen Ursprung. */
const APP_HOST = 'minimap'

/** Der Ursprung der Seite. */
const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`

/** Die Adresse der Seite der App. */
export const APP_PAGE_URL = `${APP_ORIGIN}/index.html`

/**
 * Was die Seite laden darf, als Kopfzeile jeder Antwort des Schemas. Dazu kein
 * Plugin (`object-src`). Ein Rahmen (`frame-src`) nur für die HTML-Vorschau: `http:` und
 * `https:` stehen dabei, weil Chromium einen Link nach außen sonst schon hier sperrt, bevor
 * `will-frame-navigate` feuert. Dorthin lässt ihn der Wächter im Hauptprozess trotzdem nicht
 * (`explorer/preview-frame-guard.ts`; Entscheidung des Nutzers, 9. Dezember 2026).
 * Das `<meta>` in `src/renderer/index.html` trägt dieselben Direktiven und gilt
 * auch beim Entwickeln; ein Test hält beide gleich (`app-protocol.test.ts`).
 */
export const APP_CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  // Die Renderer-Bündel der Nutzer-Erweiterungen laden über ihr eigenes Schema (erweiterungen/10,
  // `src/shared/extension-api/hosting.ts`), ohne `'unsafe-inline'` und `'unsafe-eval'`.
  "script-src 'self' minimap-extension:",
  // `'unsafe-inline'` bleibt (security/09, gemessen ohne die Erlaubnis): xterm.js legt je Terminal `<style>`-Elemente
  // an (Farben der Bildlaufleiste; ohne WebGL auch Zellmaße und Farben des Texts), Shiki färbt Code über
  // `style`-Attribute im HTML aus `v-html`, Pele schreibt `style`-Attribute ins SVG der Diagramme, und Vite lädt
  // CSS beim Entwickeln als `<style>`. Hashes passen nicht (Inhalte hängen von Farben, Maßen und Text ab), Nonces
  // setzt keine der Bibliotheken. Vue `:style` braucht es nicht: Es setzt Stile über CSSOM.
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: minimap-image:",
  "object-src 'none'",
  'frame-src minimap-preview: http: https:',
  "form-action 'none'",
  "base-uri 'none'"
].join('; ')

/**
 * Die Datei hinter einer Adresse des Schemas, nur aus dem Ordner `root` der
 * Oberfläche. `null`: fremder Ursprung, kein Pfad oder ein Pfad, der aus dem
 * Ordner hinaus führt, auch kodiert (`%2e%2e`, `..%2f`, `..%5c`).
 */
export function appFileOf(url: string, root: string, platform: PathPlatform): string | null {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return null
  }
  // `origin` taugt nicht: Für ein eigenes Schema ist er in Node `null`.
  if (parsed.protocol !== `${APP_SCHEME}:` || parsed.host !== APP_HOST) return null
  let path: string
  try {
    path = decodeURIComponent(parsed.pathname)
  } catch {
    return null
  }
  if (path.includes('\0')) return null
  // Zusammenfügen nach den Regeln des Systems, für das `platform` steht, nicht des Systems, auf dem es läuft.
  const file = (platform === 'win32' ? win32 : posix).join(root, path)
  // Der Ordner selbst ist keine Datei der Oberfläche.
  if (!containsPath(root, file, platform) || containsPath(file, root, platform)) return null
  return file
}
