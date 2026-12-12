/**
 * Der Einstieg von `npm run dev:web` (vite.config.web.ts): setzt `window.minimap`
 * aus `createApi` und dem falschen Transport, bevor die Oberfläche lädt.
 * `?view=start` zeigt die Startseite statt der Umgebung.
 */
import { createApi } from '../../src/shared/contract/client'
import { createSampleTransport, type WebView } from './sample-data'

const view: WebView = new URLSearchParams(location.search).get('view') === 'start' ? 'start' : 'environment'

const fake = createSampleTransport(view)
if (new URLSearchParams(location.search).get('view') === 'mixed') {
  const { mixedSessions } = await import('./native-overview')
  mixedSessions(fake)
}
window.minimap = { ...createApi(fake.transport), pathOfFile: () => '' }

// Erst jetzt: `app/api.ts` liest `window.minimap` beim Laden.
if (new URLSearchParams(location.search).get('view') === 'native') {
  const { showNativeChat } = await import('./native-chat')
  showNativeChat(fake)
} else await import('../../src/renderer/src/main')
