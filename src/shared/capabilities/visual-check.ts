/**
 * Die Prüfspalte und der Prüftab (erweiterungen/36, Entscheidung 3): Bildvergleich und Wiederholprüfung fragen über
 * diese Fähigkeit nach der Freigabe des Prüftabs, der Quelle eines Prototyps und zeigen einen Tab. Angeboten vom
 * Design-Studio; ohne Anbieter steht die Prüfspalte `unavailable` ohne Bildvergleich, und der Kern ruft kein
 * `studioCheck` und kein `studio`. Der Kern kennt keinen Anbieter.
 */
import * as v from 'valibot'
import { tabIdSchema } from '../browser'
import { checkTabStateSchema, prototypeId, resolvedSource } from '../studio/visual-check-schemas'
import { defineCapability, method } from './define'

export const visualCheck = defineCapability({
  name: 'visual-check',
  rule: 'one',
  renderer: {
    methods: {
      /** Die Freigabe des Prüftabs, frisch gelesen (`studio-check.show`). */
      approval: method({ input: v.undefined(), output: checkTabStateSchema, reasons: [], sync: false }),
      /** Dieselbe Freigabe aus dem Stand des Fensters, reaktiv: Endet sie, endet der Bildvergleich. */
      current: method({ input: v.undefined(), output: checkTabStateSchema, reasons: [], sync: true }),
      /** Wogegen die Quelle eines Prototyps gilt (S12). */
      resolve: method({ input: v.object({ id: prototypeId }), output: resolvedSource, reasons: [], sync: false }),
      /** Zeigt den Tab auf der Seite des Anbieters (Wiederholprüfung im Prüftab). */
      activate: method({ input: tabIdSchema, output: v.undefined(), reasons: [], sync: false })
    }
  }
})
