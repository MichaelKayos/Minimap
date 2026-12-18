/**
 * Konformität des Ersatzteils für den Port `ConnectionIpc` (architecture/114):
 * Verbindungen im Speicher, für jede Art ohne Fenster.
 */
import { fakeConnectionIpc } from '@tests/fakes/connection-ipc'
import { connectionIpcConformance } from '@tests/connection-ipc/conformance'

connectionIpcConformance('Ersatz im Speicher, Erweiterungs-Host', () => fakeConnectionIpc('extension-host'))
connectionIpcConformance('Ersatz im Speicher, lokaler Client', () => fakeConnectionIpc('local'))
