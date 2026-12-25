// Spike-Einstieg: baut den Kern ohne Fenster (`composeHeadless`) direkt, ohne die Vorprüfung von `minimap autopilot`
// (sie verlangt einen Ordner, dem Claude Code vertraut; der Spike ändert keine Konfiguration eines Agenten-Werkzeugs).
// Kein Teil der App.
import { composeHeadless } from '../../../../../src/main/app/compose'
import { hostParts, hostShell, prepareAutopilotProcess } from '../../../../../src/main/app/host-parts'

const line = (value: unknown): void => void process.stdout.write(JSON.stringify(value) + '\n')
const stopAfter = Number(process.env['SPIKE_MS'] ?? 12_000)

prepareAutopilotProcess()
const service = composeHeadless(hostParts(), hostShell, {
  root: process.env['SPIKE_PROJECT'] as never,
  config: JSON.parse(process.env['SPIKE_CONFIG'] ?? '{}') as never,
  changed: (view) => line({ event: 'changed', view }),
  synced: (event) => line({ event }),
  ready: () => line({ event: 'ready', afterMs: Math.round(performance.now()) }),
  failed(reason) {
    line({ event: 'failed', reason })
    process.exit(8)
  }
})
setTimeout(() => {
  line({ event: 'stopping' })
  service.dispose()
  setTimeout(() => process.exit(0), 2_000)
}, stopAfter)
