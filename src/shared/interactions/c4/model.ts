/**
 * Das C4-Modell der Architekturansicht (agent-driven-interactions/49, specs/gestaltung-c4.md,
 * Kurzformat `architecture` in specs/mcp/quick.mjs). Ein Modell trägt Titel, den
 * Quellstand `revision`, Elemente, Beziehungen und Sichten mit stabilen IDs.
 * Versioniert wird es über `revision` (Stand der Belege) und die Fassung der
 * Interaktion im Transport, nicht über ein eigenes Feld im Inhalt.
 *
 * Hier steht nur die Form. Die fachlichen Regeln (Ebenen, Grenzen, Sichten)
 * prüfen `element-rules.ts` und `view-rules.ts`; gelesen wird über `read.ts`.
 * Keine Texte für die Oberfläche: Namen der Arten kommen aus dem Katalog.
 */
import * as v from 'valibot'
import { filledText, localIdSchema } from '../ids'

/** Elementarten: vier Ebenen (Person und System, Container, Komponente, Code) und Deployment. */
export const C4_ELEMENT_KINDS = [
  'person',
  'system',
  'container',
  'component',
  'code',
  'node',
  'infra',
  'instance'
] as const
export type C4ElementKind = (typeof C4_ELEMENT_KINDS)[number]

/** Die sieben Sichttypen: vier Ebenen und drei ergänzende Sichten. */
export const C4_VIEW_KINDS = [
  'context',
  'container',
  'component',
  'code',
  'landscape',
  'dynamic',
  'deployment'
] as const
export type C4ViewKind = (typeof C4_VIEW_KINDS)[number]

/** Grenzen wie im Vertragsentwurf: höchstens 50 Elemente und Sichten, 100 Beziehungen und Verbindungen je Sicht. */
const MAX_ELEMENTS = 50
const MAX_RELATIONS = 100
const MAX_VIEWS = 50
const MAX_MEMBERS = 50
const MAX_LINKS = 100
const text = filledText(2_000)

const elementSchema = v.strictObject({
  id: localIdSchema,
  label: text,
  kind: v.picklist(C4_ELEMENT_KINDS),
  description: text,
  technology: v.optional(text),
  /** Die Grenze: das übergeordnete System, der Container, die Komponente oder der Knoten. */
  parent: v.optional(localIdSchema),
  /** Der Codebeleg `pfad:zeile` am Stand `revision`; ohne ihn bleibt die Angabe eine Annahme. */
  source: v.optional(text),
  /** Nur eine Instanz: das System oder der Container, den sie ausführt. */
  ref: v.optional(localIdSchema)
})

const relationSchema = v.strictObject({
  id: localIdSchema,
  from: localIdSchema,
  to: localIdSchema,
  /** Die Aktion, etwa „sendet Antwort“. */
  label: text,
  /** Protokoll oder Aufrufart, etwa IPC oder stdio. */
  protocol: text,
  /** Der Codebeleg `pfad:zeile`, etwa der Aufruf; ohne ihn bleibt die Verbindung eine Annahme. */
  source: v.optional(text)
})

const viewSchema = v.strictObject({
  id: localIdSchema,
  kind: v.picklist(C4_VIEW_KINDS),
  title: text,
  /** Das zentrale Element der Sicht; die Landschaft hat keines. */
  scope: v.optional(localIdSchema),
  /** Nur Deployment: die Umgebung, etwa „Lokal“. */
  environment: v.optional(text),
  members: v.pipe(v.array(localIdSchema), v.minLength(1), v.maxLength(MAX_MEMBERS)),
  /** Die Beziehungen der Sicht; im Ablauf ist die Reihenfolge die Schrittfolge. */
  links: v.pipe(v.array(localIdSchema), v.maxLength(MAX_LINKS))
})

/** Die Felder des Modells, so auch im Inhalt des Kurztyps `architecture` neben `type`. */
export const c4ModelEntries = {
  title: text,
  revision: localIdSchema,
  elements: v.pipe(v.array(elementSchema), v.minLength(1), v.maxLength(MAX_ELEMENTS)),
  relations: v.pipe(v.array(relationSchema), v.maxLength(MAX_RELATIONS)),
  views: v.pipe(v.array(viewSchema), v.minLength(1), v.maxLength(MAX_VIEWS))
}

export const c4ModelSchema = v.strictObject(c4ModelEntries)

export type C4Model = v.InferOutput<typeof c4ModelSchema>
export type C4Element = C4Model['elements'][number]
export type C4Relation = C4Model['relations'][number]
export type C4View = C4Model['views'][number]

/**
 * Die Prüfung eines Modells schlägt mit genau einer dieser Regeln fehl,
 * immer mit dem JSON-Pointer auf die Stelle (ab dem Modell), nie mit Text.
 */
export const C4_RULES = [
  /** Form verletzt: Feld fehlt, fremdes Feld, falsche Art oder Grenze. */
  'form',
  /** Das Modell ist als JSON zu groß für die Vorschau. */
  'too_large',
  /** Zwei Elemente, Beziehungen oder Sichten tragen dieselbe ID. */
  'duplicate_id',
  /** `parent` nennt kein Element des Modells. */
  'unknown_parent',
  /** Die Grenze passt nicht zur Ebene (Container im System, Komponente im Container …). */
  'wrong_level',
  /** Die Grenzen bilden einen Kreis. */
  'parent_cycle',
  /** Container, Komponente, Code, Knoten und Infrastruktur brauchen eine Technik. */
  'missing_technology',
  /** Der Beleg zeigt nicht auf eine Datei im Projekt oder nennt keine Zeile. */
  'invalid_source',
  /** Eine Instanz verweist nicht auf ein System oder einen Container, oder ein anderes Element verweist. */
  'instance_ref',
  /** Quelle oder Ziel einer Beziehung ist kein Element des Modells. */
  'unknown_endpoint',
  /** Der Geltungsbereich fehlt, ist unbekannt oder passt nicht zur Sicht. */
  'wrong_scope',
  /** Die Deployment-Sicht nennt keine Umgebung. */
  'missing_environment',
  /** Ein Mitglied der Sicht kommt zweimal vor. */
  'duplicate_member',
  /** Ein Mitglied der Sicht ist kein Element des Modells. */
  'unknown_member',
  /** Die Elementart gehört nicht in diese Sicht. */
  'member_kind',
  /** Das Element liegt außerhalb der Grenze der Sicht. */
  'outside_boundary',
  /** Die Instanz oder Infrastruktur liegt nicht im Knoten der Umgebung. */
  'outside_environment',
  /** Das zentrale Element der Ebene fehlt in der Sicht. */
  'missing_focus',
  /** Der Ablauf hat keinen Schritt. */
  'empty_flow',
  /** Die Sicht nennt eine unbekannte Beziehung. */
  'unknown_relation',
  /** Quelle oder Ziel der Beziehung ist in der Sicht nicht sichtbar. */
  'hidden_link_end',
  /** Eine statische Sicht nennt dieselbe Beziehung zweimal; nur der Ablauf darf sie wiederholen. */
  'repeated_link'
] as const
export type C4Rule = (typeof C4_RULES)[number]

/** Ein abgewiesenes Modell: Stelle als JSON-Pointer ab dem Modell und die verletzte Regel. */
export interface C4Problem {
  path: string
  rule: C4Rule
}

/** Ein Problem an einer Stelle. */
export const problem = (path: string, rule: C4Rule): C4Problem => ({ path, rule })
