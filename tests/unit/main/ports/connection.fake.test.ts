/**
 * Konformität der Ersatzteile für den Port `Connection` (architecture/112):
 * dieselbe Suite wie die Hülle einer Seite von Electron.
 */
import { fakeConnection, fakePage } from '@tests/fakes/connection'
import { connectionConformance } from '@tests/connection/conformance'

let next = 0

connectionConformance('fakePage', () => {
  const page = fakePage(++next)
  return { connection: page, sent: () => page.send.mock.calls, close: page.close }
})

connectionConformance('fakeConnection', () => {
  const host = fakeConnection(`erweiterungen-${++next}`, 'extension-host')
  return { connection: host, sent: () => host.send.mock.calls, close: host.close }
})
