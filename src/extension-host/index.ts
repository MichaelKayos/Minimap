/**
 * Einstieg des Erweiterungs-Host-Prozesses (architecture/115, erweiterungen/12, ADR 0024): ein `utilityProcess`, den
 * der Kern startet (`adapters/electron/extension-host-port.ts`, gebaut als eigenes Bündel `extension-host.js`). Nur
 * hier steht `process.parentPort` (Lint `allowedCalls.parentPort`). Verbunden startet er die Haupt-Teile (`./run.ts`).
 *
 * Kommt keine Verbindung zustande, steht der Grund in stderr (der Kern schreibt das Ende davon ins Protokoll), und
 * der Prozess endet mit 1. Trennt der Kern ihn, weil er Ereignisse nicht schnell genug quittierte (`slow-consumer`),
 * endet er mit `SLOW_CONSUMER_EXIT`: Der Kern startet ihn neu, ohne es als Absturz zu zählen.
 */
import { SLOW_CONSUMER_EXIT } from '../shared/extension-api/host-process'
import { connectToCore } from './connect'
import { moduleUrl } from './module-url'
import { runHost } from './run'

void connectToCore(process.parentPort).then(async (connected) => {
  if ('reason' in connected) {
    process.stderr.write(`Erweiterungs-Host: keine Verbindung (${connected.reason})\n`)
    process.exit(1)
  }
  const reason = await runHost(connected, ({ code }) => import(/* @vite-ignore */ moduleUrl(code)))
  process.exit(reason === 'slow-consumer' ? SLOW_CONSUMER_EXIT : 0)
})
