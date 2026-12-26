/**
 * Die Fernsteuerung der Testbuilds (Job 18): Server, Zertifikat und Handyseite sind echt, getrennt sind der Ordner der
 * Kopplungen (im Testprofil statt `~/.minimap-remote`), der Port (ein freier statt 47831) und die Adresse. Die Schleife
 * `127.0.0.1` gibt es auf jedem Rechner, und nichts lauscht während der Tests im Netz. Die Vorgabe steht nur in diesem
 * Bau: Die ausgelieferte App liest sie weder aus der Umgebung noch aus Argumenten.
 */
import { join } from 'node:path'
import { remoteHost } from '../../../src/main/app/remote-host'
import type { RemoteControl } from '../../../src/main/ports/remote-control'

const place = {
  // `profile.ts` prüft die Variable vorher.
  folder: join(process.env['MINIMAP_E2E_ROOT'] ?? '', 'remote-control'),
  addresses: ['127.0.0.1'],
  port: 0
}

export const isolatedRemote: RemoteControl = (chat, log, invites) => remoteHost(chat, log, place, invites)
