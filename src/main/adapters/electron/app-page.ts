/**
 * Woran der Hauptprozess die Seite der App erkennt (A12): die `index.html`
 * über das Schema `app://` (technik/181) oder, beim Entwickeln, der Dev-Server.
 * Andere Seiten, auch eine Datei über `file://`, eine Vorschau oder ein Fenster,
 * das woanders hin navigiert ist, fragen nicht.
 */
import { APP_PAGE_URL } from './app-protocol'

export function appPageMatcher(devServerUrl: string | undefined): (url: string) => boolean {
  const devOrigin = devServerUrl ? new URL(devServerUrl).origin : undefined
  return (url) => {
    let parsed: URL
    try {
      parsed = new URL(url)
    } catch {
      return false
    }
    if (devOrigin && parsed.origin === devOrigin) return true
    parsed.hash = ''
    parsed.search = ''
    return parsed.href === APP_PAGE_URL
  }
}
