/**
 * `trust-exemption` (Haupt, ein Anbieter, nur Kern für immer; erweiterungen/32, Entscheidung 4): die Ausnahme von der
 * Vertrauensfrage für den Entwicklungsordner. Der Lader fragt nur sie (`exemptOf` in
 * `src/main/ipc/plugins/trust-exemption.ts`) und kennt den Entwicklermodus nicht. Geschlossen bei Fehlern: Nur
 * `{ value: true }` hebt die Frage auf; ohne Anbieter, mit `unavailable` oder einem Wurf gilt sie.
 *
 * `covers({ id, environment? })`: ob der Ordner der Erweiterung `id` der Entwicklungsordner ist, ohne `environment`
 * in `userData/extensions`, sonst in `<environment>/.minimap/extensions`. `folder()`: der Entwicklungsordner selbst,
 * für die Werkzeuge „extensions“ (`reload`, `status` nur dort). Beide synchron, darum nie für Nutzer (Q7, Q8).
 */
import * as v from 'valibot'
import { MAX_PATH } from '../contract/values'
import { defineCapability, method } from './define'

const absolute = v.pipe(v.string(), v.nonEmpty(), v.maxLength(MAX_PATH), v.brand('AbsolutePath'))

export const trustExemption = defineCapability({
  name: 'trust-exemption',
  rule: 'one',
  main: {
    methods: {
      covers: method({
        input: v.object({ id: v.pipe(v.string(), v.nonEmpty(), v.maxLength(64)), environment: v.optional(absolute) }),
        output: v.boolean(),
        reasons: [],
        sync: true
      }),
      folder: method({ input: v.undefined(), output: v.optional(absolute), reasons: [], sync: true })
    }
  }
})
