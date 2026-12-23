/**
 * Vertrag der eigenen Vorlagen (agent-driven-interactions/23; Q41, Q48): die persönlichen, Projekt- und Teamvorlagen
 * der Umgebung dieses Fensters mit den abgewiesenen Teamdateien, die Bereinigungsvorschau einer Frage und das
 * Speichern genau des gezeigten Stands. Nur für eine Frage der Umgebung dieses Fensters, sonst `unauthorized`. Eine
 * Teamvorlage schreibt eine neue Datei unter `.minimap/templates/`, nie über eine vorhandene; alles andere bleibt in
 * den App-Daten.
 */
import * as v from 'valibot'
import { componentDefinitionSchema } from '../interactions/components/definition'
import { counterSchema, filledText, interactionIdSchema } from '../interactions/ids'
import { INTERACTION_REASONS } from '../interactions/reasons'
import { REMOVED_PARTS, TEMPLATE_BLOCKS } from '../interactions/templates/clean'
import { TEMPLATE_GOALS, TEMPLATE_SCOPES, USER_TEMPLATE_SCOPES } from '../interactions/templates'
import { none, request } from './define'

const text = (max: number) => v.pipe(v.string(), v.maxLength(max))
const refused = v.object({ reason: v.picklist(INTERACTION_REASONS), path: v.exactOptional(v.string()) })

const row = v.object({
  id: text(64),
  version: counterSchema,
  origin: v.picklist(TEMPLATE_SCOPES),
  goal: v.picklist(TEMPLATE_GOALS),
  title: text(200),
  contentType: text(64)
})

/** Eine eigene Komponente des Agenten (Ticket 59, Q95): Herkunft `own`, alle Versionen aufsteigend. */
const component = v.object({
  id: text(64),
  title: text(200),
  origin: v.literal('own'),
  definitions: v.array(componentDefinitionSchema)
})

const rejected = v.object({
  file: text(260),
  reason: v.picklist(INTERACTION_REASONS),
  path: v.exactOptional(text(200))
})

const kept = v.variant('part', [
  v.object({ part: v.literal('type'), type: text(64) }),
  v.object({ part: v.literal('field'), name: text(64) }),
  v.object({ part: v.literal('path'), path: text(1_024) })
])

const preview = v.object({
  version: counterSchema,
  kept: v.array(kept),
  removed: v.array(v.object({ part: v.picklist(REMOVED_PARTS), count: v.exactOptional(v.number()) })),
  blocked: v.exactOptional(v.picklist(TEMPLATE_BLOCKS))
})

export const interactionLibrary = {
  /** Die eigenen Vorlagen der Umgebung dieses Fensters, geprüft, und die abgewiesenen Teamdateien. */
  list: request('interaction-library.list', {
    in: none,
    out: v.object({ templates: v.array(row), rejected: v.array(rejected) }),
    reads: true
  }),
  /** Was die Bereinigung einer Frage entfernt und was bleibt, für ihre gezeigte Fassung; ändert nichts. */
  preview: request('interaction-library.preview', {
    in: v.object({ interactionId: interactionIdSchema }),
    out: v.union([preview, refused]),
    reads: true
  }),
  /** Speichert die bereinigte Vorlage der Fassung `version`; eine neuere Fassung ist `conflict`. */
  save: request('interaction-library.save', {
    in: v.object({
      interactionId: interactionIdSchema,
      version: counterSchema,
      origin: v.picklist(USER_TEMPLATE_SCOPES),
      name: filledText(200)
    }),
    out: v.union([v.object({ id: text(64), version: counterSchema }), refused])
  }),
  /** Entfernt alle Fassungen einer eigenen Vorlage. */
  remove: request('interaction-library.remove', {
    in: v.object({ id: text(64) }),
    out: v.union([v.object({ id: text(64) }), refused])
  }),
  /**
   * Die Definitionen, die Agenten in der Umgebung dieses Fensters mit define_component gespeichert haben (Ticket 60),
   * je ID mit allen Versionen; geprüft bei jedem Lesen. Zum Ansehen im Katalog, nichts sendet.
   */
  components: request('interaction-library.components', {
    in: none,
    out: v.object({ components: v.array(component) }),
    reads: true
  })
}
