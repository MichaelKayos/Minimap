/**
 * `design-studio.tabs` (Renderer, Regel „viele“, erweiterungen/36, Entscheidung 5): Reiter, die andere Erweiterungen
 * dem Design-Studio beitragen. Der Name steht im Namensraum des Studios; nur sein Renderer-Teil liest die Fähigkeit
 * (`capabilities.all('design-studio.tabs')`). Die Datei steht im Katalog des Kerns, damit die Probe „Entfernen“ von
 * `design-studio` sie stehen lässt. Kern- und Nutzer-Erweiterungen dürfen sie anbieten (Nutzer über `userParts`,
 * erweiterungen/26), eigene Fähigkeiten erklären dürfen Nutzer nicht (erweiterungen/38).
 *
 * Ein Reiter hat bis zu vier Teile: `entry` steht im Bereich „Studio“ der Seitenleiste über den Prototypen (Knopf,
 * Liste), `panel` nimmt die Seitenleiste ein, solange er offen ist, `stage` die Bühne der Studio-Seite, und `start`
 * steht als Knopf auf der leeren Bühne vor „Prototyp öffnen“ (erweiterungen/31; vor seinem Klick zeigt das Studio die
 * Liste und schließt offene Seitenleisten der Reiter). Die
 * Komponenten stehen in den Daten von `tabs()`, weil Komponenten einer Fähigkeit sonst Pflicht sind (`components`).
 *
 * Synchron: Das Studio liest die Reiter reaktiv. Ohne Node und Vue.
 */
import * as v from 'valibot'
import { isRecord } from '../util/as-object'
import { defineCapability, method } from './define'

/** Je Anbieter eindeutig. */
const tabIdSchema = v.pipe(v.string(), v.regex(/^[a-z][a-z0-9-]{0,63}$/))
/** Eine Vue-Komponente; nur im Fenster. */
const componentSchema = v.custom<object>(isRecord)
/** Eine Komponente, die erst beim Zeigen lädt. */
const loadSchema = v.object({
  load: v.custom<() => Promise<{ default: object }>>((value) => typeof value === 'function')
})

const studioTabSchema = v.object({
  id: tabIdSchema,
  /** Über den Prototypen im Bereich „Studio“ (Knopf, Liste). */
  entry: v.optional(componentSchema),
  /** Nimmt die Seitenleiste ein, solange der Reiter offen ist. */
  panel: v.optional(loadSchema),
  /** Nimmt die Bühne der Studio-Seite ein, solange der Reiter offen ist. */
  stage: v.optional(loadSchema),
  /** Ein Knopf auf der leeren Bühne (erweiterungen/31). */
  start: v.optional(componentSchema)
})

export type StudioTabParts = v.InferOutput<typeof studioTabSchema>

export const designStudioTabs = defineCapability({
  name: 'design-studio.tabs',
  rule: 'many',
  renderer: {
    methods: {
      /** Die Reiter dieses Anbieters; ein Anbieter darf mehrere haben. */
      tabs: method({
        input: v.undefined(),
        output: v.pipe(v.array(studioTabSchema), v.maxLength(20)),
        reasons: [],
        sync: true
      }),
      /** Ist der Reiter offen? Liest Stores, wie `ribbonCount`. */
      open: method({ input: tabIdSchema, output: v.boolean(), reasons: [], sync: true }),
      /** Schließt den Reiter; das Studio ruft es, wenn ein Browser-Tab aktiv wird oder der Anbieter ausgeht. */
      close: method({ input: tabIdSchema, output: v.undefined(), reasons: [], sync: true })
    }
  }
})
