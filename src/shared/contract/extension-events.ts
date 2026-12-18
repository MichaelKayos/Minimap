/**
 * Eigene Ereignisse der Erweiterungen senden (erweiterungen/16, Q32, ADR 0027): Ein Renderer-Teil im Fenster und ein
 * Haupt-Teil im Erweiterungs-Host senden ein Ereignis `ext.<id>.<was-geschah>` an den Kern. Der Kern prüft, dass es
 * ihrer eigenen Kennung gehört, dass die Erweiterung für den Absender läuft und dass Name und Nutzlast zu ihrem
 * Manifest passen; dann vergibt der Sink `id` und `at`, schreibt es ins Journal und gibt es an die Abos. Ereignisse
 * des Kerns kann keine Erweiterung senden.
 *
 * Welche Erweiterung sendet, nennt sie selbst (`extension`), wie in der API v1: kein Sicherheitsrand, ein Gurt für
 * ehrliche Erweiterungen.
 */
import * as v from 'valibot'
import { eventIdSchema } from '../brands'
import { request } from './define'
import { cliName } from './values'

/**
 * Warum ein Ereignis nicht hinausging: Es gehört nicht unter `ext.<eigene id>.*` (auch jedes des Kerns), die
 * Erweiterung läuft für den Absender nicht, ihr Manifest erklärt es nicht, oder die Nutzlast passt nicht.
 */
const PUBLISH_REASONS = ['not-own', 'not-running', 'unknown-event', 'invalid-payload'] as const
export type PublishReason = (typeof PUBLISH_REASONS)[number]

export const extensionEvents = {
  publish: request('extension-events.publish', {
    in: v.object({
      extension: cliName,
      name: v.pipe(v.string(), v.maxLength(200)),
      payload: v.unknown()
    }),
    out: v.union([v.object({ id: eventIdSchema }), v.object({ reason: v.picklist(PUBLISH_REASONS) })]),
    clients: ['window', 'extension-host']
  })
}
