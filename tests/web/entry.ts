/**
 * Der Einstieg von `npm run dev:web` (vite.config.web.ts): setzt `window.minimap`
 * aus `createApi` und dem falschen Transport, bevor die Oberfläche lädt.
 * `?view=start` zeigt die Startseite statt der Umgebung.
 */
import { createApi } from '../../src/shared/contract/client'
import { createSampleTransport, type WebView } from './sample-data'

const query = new URLSearchParams(location.search)
const requestedView = query.get('view')
const view: WebView = requestedView === 'start' ? 'start' : 'environment'
const language = query.get('language') === 'en' ? 'en' : 'de'
const fake = createSampleTransport(view, language)
if (requestedView === 'mixed') {
  const { mixedSessions } = await import('./native-overview')
  mixedSessions(fake, fake.nativeReviewSent)
}
window.minimap = { ...createApi(fake.transport), pathOfFile: () => '' }

// Erst jetzt: `app/api.ts` liest `window.minimap` beim Laden.
if (requestedView === 'native') {
  if (new URLSearchParams(location.search).has('preview')) {
    const { previewSession } = await import('./native-preview')
    previewSession(fake)
  }
  const { showNativeChat } = await import('./native-chat')
  showNativeChat(fake)
} else await import('../../src/renderer/src/main')
