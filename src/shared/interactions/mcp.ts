/**
 * Die dreizehn Werkzeuge der Interaktionsseiten (Q6, Q22, vertrag.md, Kernwerkzeuge) und ihre Eingaben als
 * Valibot-Schemas: die acht Kernwerkzeuge, die drei des Katalogs (13), get_docs (14) und define_component (59). Rein,
 * ohne Dateisystem. Ihre Namen sind die im Controller und in der Idempotenz des `requestKey`; Agenten rufen die
 * Operationen, die `operation-names.ts` ihnen zuordnet. Keine Eingabe trägt Identität: Die kommt aus dem Token.
 */
import * as v from 'valibot'
import { counterSchema, cursorSchema, interactionIdSchema, localIdSchema, requestKeySchema } from './ids'
import { closeInputSchema, createFrameSchema, INTERACTION_STATES, reviseInputSchema, waitMsSchema } from './interaction'
import { TEMPLATE_GOALS, TEMPLATE_SCOPES } from './templates/template'
import { DOC_PATHS } from './docs/paths'
import { componentDefinitionSchema } from './components/definition'

/** Was list_templates und get_template lesen: Vorlagen (Standard) oder Definitionen eigener Komponenten (59). */
const CATALOG_KINDS = ['template', 'component'] as const

export const INTERACTION_TOOLS = [
  'get_capabilities',
  'create_interaction',
  'update_interaction',
  'wait_for_response',
  'get_response',
  'get_state',
  'list_interactions',
  'close_interaction',
  // Der Katalog der Standardvorlagen (agent-driven-interactions/13, Q43, Q90): angehängt, damit die Kernwerkzeuge
  // ihre Stellen behalten.
  'list_templates',
  'get_template',
  'create_from_template',
  // Dokumentation und Skill (agent-driven-interactions/14, Q70): angehängt wie der Katalog.
  'get_docs',
  // Eigene Komponenten prüfen und speichern (agent-driven-interactions/59, E12, Q90): angehängt wie der Katalog.
  'define_component'
] as const

export type InteractionTool = (typeof INTERACTION_TOOLS)[number]

export const isInteractionTool = (name: string): name is InteractionTool =>
  INTERACTION_TOOLS.some((tool) => tool === name)

/** Die Eingabe je Werkzeug, äußerer Rahmen; Inhalt und Nutzschema prüft danach der Vertrag aus 01. */
export const interactionInputSchemas = {
  get_capabilities: v.strictObject({ majorVersion: v.optional(counterSchema) }),
  create_interaction: createFrameSchema,
  update_interaction: reviseInputSchema,
  wait_for_response: v.strictObject({
    interactionId: interactionIdSchema,
    afterSequence: cursorSchema,
    waitMs: v.optional(waitMsSchema)
  }),
  get_response: v.strictObject({
    interactionId: interactionIdSchema,
    afterSequence: cursorSchema,
    ackThrough: v.optional(cursorSchema)
  }),
  get_state: v.strictObject({ interactionId: interactionIdSchema, version: v.optional(counterSchema) }),
  list_interactions: v.strictObject({
    state: v.optional(v.picklist(INTERACTION_STATES)),
    cursor: v.optional(v.pipe(v.string(), v.maxLength(64)))
  }),
  close_interaction: closeInputSchema,
  list_templates: v.strictObject({
    query: v.optional(v.pipe(v.string(), v.maxLength(200))),
    goal: v.optional(v.picklist(TEMPLATE_GOALS)),
    scope: v.optional(v.picklist(TEMPLATE_SCOPES)),
    majorVersion: v.optional(counterSchema),
    kind: v.optional(v.picklist(CATALOG_KINDS))
  }),
  get_template: v.strictObject({
    id: localIdSchema,
    version: counterSchema,
    kind: v.optional(v.picklist(CATALOG_KINDS))
  }),
  create_from_template: v.strictObject({
    requestKey: requestKeySchema,
    id: localIdSchema,
    version: counterSchema,
    data: v.optional(v.record(v.string(), v.unknown())),
    waitMs: v.optional(waitMsSchema)
  }),
  get_docs: v.strictObject({ path: v.optional(v.picklist(DOC_PATHS)), majorVersion: v.optional(counterSchema) }),
  define_component: v.strictObject({
    requestKey: requestKeySchema,
    action: v.picklist(['validate', 'save']),
    definition: componentDefinitionSchema
  })
} as const satisfies Record<InteractionTool, v.GenericSchema>

export type InteractionInput<T extends InteractionTool> = v.InferOutput<(typeof interactionInputSchemas)[T]>

const call = <T extends InteractionTool>(tool: T) =>
  v.object({ tool: v.literal(tool), input: interactionInputSchemas[tool] })

/** Ein Werkzeugaufruf: Werkzeug und seine Eingabe. */
export const interactionRequestSchema = v.variant('tool', [
  call('get_capabilities'),
  call('create_interaction'),
  call('update_interaction'),
  call('wait_for_response'),
  call('get_response'),
  call('get_state'),
  call('list_interactions'),
  call('close_interaction'),
  call('list_templates'),
  call('get_template'),
  call('create_from_template'),
  call('get_docs'),
  call('define_component')
])

export type InteractionRequest = v.InferOutput<typeof interactionRequestSchema>
