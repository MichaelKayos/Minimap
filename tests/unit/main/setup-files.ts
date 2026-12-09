/**
 * Die Dateien der Umgebung für die Unit-Tests des Hauptprozesses: der Node-Adapter
 * auf einem Temp-Ordner, wie im Zusammenbau gesetzt (`provideEnvironmentFiles`).
 * Ein Test, der keine Platte will, setzt davor einen Fake (`tests/fakes/memory-files.ts`).
 */
import { beforeEach } from 'vitest'
import { provideEnvironmentFiles } from '../../../src/main/environment-files'

// Erst im Test geladen: Ein `vi.mock` auf `node:fs` in der Testdatei gilt so auch für den Adapter.
beforeEach(async () => {
  provideEnvironmentFiles((await import('../../../src/main/adapters/node-files/text-files')).environmentFiles)
})
