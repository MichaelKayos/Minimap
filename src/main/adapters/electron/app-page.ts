/**
 * Woran der Hauptprozess die Seite der App erkennt (A12): die `index.html`
 * aus dem Paket oder, beim Entwickeln, der Dev-Server. Andere Seiten, auch
 * eine Vorschau oder ein Fenster, das woanders hin navigiert ist, fragen nicht.
 */
import { pathToFileURL } from 'node:url'

export function appPageMatcher(indexFile: string, devServerUrl: string | undefined): (url: string) => boolean {
  const page = pathToFileURL(indexFile).href.toLowerCase()
  const devOrigin = devServerUrl ? new URL(devServerUrl).origin : undefined
  return (url) => {
    let parsed: URL
    try {
      parsed = new URL(url)
    } catch {
      return false
    }
    if (devOrigin && parsed.origin === devOrigin) return true
    if (parsed.protocol !== 'file:') return false
    parsed.hash = ''
    parsed.search = ''
    // Laufwerksbuchstaben schreibt Windows mal groß, mal klein.
    return parsed.href.toLowerCase() === page
  }
}
