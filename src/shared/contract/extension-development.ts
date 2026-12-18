/**
 * Vertrag des Entwicklermodus der Nutzer-Erweiterungen (erweiterungen/13, Q25, Q36): Schalter und Entwicklungsordner.
 * Nur ein Fenster darf sie rufen (ohne `clients`), nie der Erweiterungs-Host oder ein Werkzeug für Agenten. Der Ordner
 * kommt nur aus dem Ordnerdialog des Systems (`choose-folder`), nie als Pfad über den Vertrag: Er schaltet die
 * Ausnahme von der Vertrauensfrage frei (`src/main/ipc/plugins/extension-development.ts`).
 */
import * as v from 'valibot'
import { none, request } from './define'

const path = v.pipe(v.string(), v.maxLength(4096))

export const extensionDevelopment = {
  /** Modus, gewählter Ordner und ob dieses Fenster einen Ordner zeigt (dann gibt es „Neue Erweiterung…“). */
  state: request('extension-development.state', {
    in: none,
    out: v.object({ on: v.boolean(), folder: v.optional(path), here: v.boolean() }),
    reads: true
  }),
  /** Schaltet den Entwicklermodus. */
  setOn: request('extension-development.set-on', {
    in: v.object({ on: v.boolean() }),
    out: v.union([v.object({ saved: v.literal(true) }), v.object({ reason: v.literal('failed') })])
  }),
  /** Öffnet den Ordnerdialog; die Wahl wird der Entwicklungsordner, wenn sie der Ordner einer Erweiterung ist. */
  chooseFolder: request('extension-development.choose-folder', {
    in: none,
    out: v.union([
      v.object({ folder: path }),
      v.object({ reason: v.picklist(['cancelled', 'not-extension-folder', 'failed']) })
    ])
  })
}
