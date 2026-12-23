/**
 * Die Werkzeuge für `tools/list` (vertrag.md: acht Kernwerkzeuge, der Katalog aus 13, get_docs aus 14 und
 * define_component aus 59): Beschreibung für den
 * Agenten und das Eingabeschema, abgeleitet aus den Valibot-Schemas des
 * Vertrags. Was JSON Schema nicht ausdrückt (Marke, Prüffunktion), prüft das
 * Gateway beim Aufruf mit demselben Valibot-Schema.
 */
import { toJsonSchema } from '@valibot/to-json-schema'
import { INTERACTION_TOOLS, interactionInputSchemas, type InteractionTool } from '../../../shared/interactions/mcp'
import { CONTENT_TYPES } from '../../../shared/interactions/mcp-results'
import type { QuickTypeName } from '../../../shared/interactions/quick'

/**
 * Je Inhaltstyp eine knappe Zeile für die Werkzeugliste (46): wozu der Typ dient, ohne Form und Regeln. Die
 * Einzelheiten (Schema, kopierbarer Aufruf, Antwort, Fehlerfälle) liefert get_docs `quick/<typ>`; ein neuer Kurztyp
 * ohne Zeile bricht die Typprüfung.
 */
const TYPE_LINES = {
  choice: 'one option',
  compose: 'several leaves on one page (choice, ranking, slider, compare, text, plan, many, single, steps, data)',
  budget: 'order tasks within minutes',
  scope: 'agree on scope, exclusions, acceptance',
  sources: 'pick sources, grants no access',
  matrix: 'weigh variants against criteria',
  batch: 'accept, defer or reject each suggestion',
  bug: 'collect steps, expected and actual behaviour',
  handoff: 'prepare a handoff, sends nothing',
  style: 'compare visual directions',
  architecture: 'show a C4 model, informational',
  quiz: 'practice locally, informational',
  api: 'compare contract changes and consumers',
  grilling: 'linked questions one at a time',
  report: 'publish findings with evidence, compare versions, informational',
  database: 'preview a new column in a target table with optional columns and keys, runs no SQL',
  failure: 'explore retry timing, synthetic',
  impact: 'pick test areas after a change',
  access: 'propose permissions per role, grants nothing',
  adr: 'record an architecture decision with drawbacks and reason, writes no file',
  component: 'use your saved definition by componentId and version with a new subject'
} as const satisfies Record<QuickTypeName, string>

function createDescription(): string {
  const types = Object.entries(TYPE_LINES).map(([type, line]) => `${type} (${line})`)
  return [
    'Ask in the current Minimap session with requestKey and content {type,…}.',
    'A choice needs no other call: {type:"choice",question,options:[{id,label},…]}; the answer event payload is {optionId}.',
    `Types: ${types.join('; ')}; custom (own isolated page).`,
    'For any other type read get_docs {path:"quick/<type>"} first: schema, a copyable call, the payload and typical errors (custom: examples/custom).',
    'Reuse the key on retry. With waitMs (0 to 30000) the first answer may come back directly; pending means wait_for_response with the same cursor, never ask twice.',
    'Errors carry reason, path, rule and docs: fix the field and call again with the same key.'
  ].join(' ')
}

const DESCRIPTIONS: Readonly<Record<InteractionTool, string>> = {
  get_capabilities: 'Purposes, modes, levels, limits and tools this Minimap supports. Call once before the first page.',
  create_interaction: createDescription(),
  update_interaction:
    'Publish a new version of your interaction, based on the version you showed (baseVersion): either a full content, or sections:[{sectionId,content}] to replace only objects with that unique id (a leaf, step, option or data node) and keep the rest; the result is checked like a full content. The user keeps inputs the new version still accepts; changed parts are marked for review. A changed version needs a new confirmation. The user can restore an earlier version as a new one; then your baseVersion is stale (conflict) and get_state shows the current version.',
  wait_for_response:
    'Wait up to waitMs (at most 30000) for the next released event after afterSequence. Returns the event, or pending with an unchanged cursor. pending does not end the question. Reading confirms nothing: after you processed the event, call get_response with ackThrough set to its sequence, or the user keeps seeing the answer as not delivered.',
  get_response:
    'Read all released events after afterSequence in order. Always set ackThrough to the last sequence you processed without gaps; only that marks answers as delivered to you.',
  get_state:
    'The released state of your interaction: version, revision, state and last sequence. Only while the user releases single fields live: live {version, fields} with just those values; it ends on revoke or a new version. User markers arrive as feedback events with anchor (page, section:<id>, point:<x>,<y>@<w>x<h> on the visible page) and comment.',
  list_interactions: 'Your own visible interactions, optionally by state, one page at a time.',
  close_interaction:
    'Close your interaction with a reason from the fixed catalog. Closing never means the user agreed.',
  list_templates:
    'Search the local catalog of templates by the user\'s goal, e.g. {query:"self-test on the API"} or {goal:"decision"|"quiz"|"report"}. Standard templates come first (origin app), then the user\'s own: personal, project and team (scope filters by origin; team templates come from the repository and are checked on every read). Each hit names its use case, what you get back and whether this Minimap can create it now (available); with a query the best hit is recommended. With kind:"component" only your saved component definitions of this project: id, title, origin, latest version and all versions. No model call.',
  get_template:
    'Read one template by id and exact version: example content, the fields data may replace, the return value with an example payload and a ready create_from_template call. With kind:"component" the saved component definition of exactly that version, without any answers.',
  create_from_template:
    'Create an interaction from a template: requestKey, id, version and optional data. Without data the example is used; with data the listed fields are taken only from data, the others stay. The same checks and keys as create_interaction apply; errors point into /data. Returns what create_interaction returns plus the template id and version.',
  define_component:
    'Declare a reusable form once: requestKey, action validate (checks, stores nothing) or save (checks and stores an immutable version in the local catalog of this project), and definition {id, version, title, fields:[{id, label, kind text|notes|number|choice|many, options for choice and many, optional}]}. Same id and version with the same definition returns the same entry; changed content needs a new version, else conflict. No scripts, permissions, answers or defaults. Find saved ones with list_templates {kind:"component"} and read one with get_template {kind:"component", id, version}. Details and errors: get_docs {path:"definitions"}.',
  get_docs:
    'Documentation for this contract version, one part at a time: quickstart, events, components, quick/<type> (content schema and payload), security, examples (one runnable call per level quick, compose, custom), skill (when to offer a page, which level, visual quality) and definitions (own components with define_component). Without path the list of paths. Read only what you need.'
}

const schemaOf = (name: InteractionTool) =>
  toJsonSchema(interactionInputSchemas[name], {
    typeMode: 'input',
    errorMode: 'throw',
    ignoreActions: ['brand', 'check', 'safe_integer', 'iso_timestamp']
  })

/**
 * Das kleine Schema des Kurzformats prüft nur den gemeinsamen Rahmen: `content`
 * ist ein Objekt mit einem der umgesetzten Typen. Die volle Form je Typ und die
 * Fachregeln prüft der Server beim Aufruf (`readContent`, `quick/index.ts`);
 * ein anderer Typ ist dort `unsupported`, nicht ein Formfehler.
 */
const contentFrame = {
  type: 'object',
  required: ['type'],
  properties: { type: { enum: [...CONTENT_TYPES] } },
  additionalProperties: true
}

function inputSchemaOf(name: InteractionTool) {
  const schema = schemaOf(name)
  if (name !== 'create_interaction' || !schema.properties) return schema
  return { ...schema, properties: { ...schema.properties, content: contentFrame } }
}

export const interactionToolDescriptors = INTERACTION_TOOLS.map((name) => ({
  name,
  description: DESCRIPTIONS[name],
  inputSchema: inputSchemaOf(name)
}))
