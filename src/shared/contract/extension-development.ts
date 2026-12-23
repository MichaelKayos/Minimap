/**
 * Vertrag des Entwicklermodus der Nutzer-Erweiterungen (erweiterungen/13, Q25, Q36): der Entwicklungsordner. Gehört
 * seit erweiterungen/32 der Kern-Erweiterung `extension-development`; ohne eigenen Schalter (sie an heißt Modus an).
 * Nur ein Fenster darf sie rufen (ohne `clients`), nie der Erweiterungs-Host oder ein Werkzeug für Agenten. Der Ordner
 * kommt nur aus dem Ordnerdialog des Systems (`choose-folder`), nie als Pfad über den Vertrag: Er schaltet die
 * Ausnahme von der Vertrauensfrage frei (`src/main/ipc/plugins/extension-development/`).
 */
import * as v from 'valibot'
import { none, request } from './define'

const path = v.pipe(v.string(), v.maxLength(4096))

export const extensionDevelopment = {
  /** Gewählter Ordner und ob dieses Fenster einen Ordner zeigt (dann gibt es „Neue Erweiterung…“). */
  state: request('extension-development.state', {
    in: none,
    out: v.object({ folder: v.optional(path), here: v.boolean() }),
    reads: true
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
