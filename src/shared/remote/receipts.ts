import * as v from 'valibot'
import { missingRef } from './mentions'

/**
 * Warum eine Nachricht oder Aktion nicht ankam. `gone`: Session, Recht oder Verbindung ist weg. `closed`: Ihr Projekt
 * hat kein Fenster mehr. `changed`: Der Stand, auf den sie sich bezog, gilt nicht mehr. `busy`: Dort gibt gerade
 * jemand anderes etwas ein. `unsuited`: So etwas nimmt die Session gerade nicht an. `command`: So, wie der
 * Auftrag beginnt, läse der Anbieter ihn als Befehl. `handed`: Der Autopilot arbeitet in ihrem Pull Request. `failed`: Beim Übergeben scheiterte es.
 * `no-file`: Die Datei, bei der er geweckt werden soll, fehlt im Projekt oder ist kein Text.
 * `no-name`: Der neue Name ist leer. `no-item`: Einträge, die mitgehen sollten (`missing`), gibt es nicht mehr.
 * `register`: Minimap kann das Session-Register nicht lesen oder speichern.
 * `forbidden`: Dieser Chat handelt ohne Rückfrage, und dem Gerät fehlt das Recht für Freigaben.
 */
export const remoteRefused = v.object({
  reason: v.picklist([
    'gone',
    'closed',
    'changed',
    'busy',
    'register',
    'unsuited',
    'command',
    'handed',
    'failed',
    'no-file',
    'no-name',
    'no-item',
    'forbidden'
  ]),
  missing: v.optional(v.array(missingRef))
})
export type RemoteInputRefusal = v.InferOutput<typeof remoteRefused>['reason']
export type RemoteReceipt = { value: true } | v.InferOutput<typeof remoteRefused>
/** Warum ein Terminal eine Eingabe nicht annahm. Die ausgeschlossenen Gründe meldet nur der Chat der App. */
export type TerminalRefusal = Exclude<
  RemoteInputRefusal,
  'register' | 'handed' | 'no-file' | 'no-name' | 'no-item' | 'forbidden'
>
export type TerminalReceipt = { value: true } | { reason: TerminalRefusal }
