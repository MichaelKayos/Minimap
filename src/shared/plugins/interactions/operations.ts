/**
 * Die Operationen der Interaktionsseiten in der Agenten-API (agenten-zugriff/26, ADR 0047): je Werkzeug des
 * Controllers eine, mit demselben Eingabeschema. Nur eigene Läufe rufen sie (`callers`), ohne Rückfrage:
 * Die Freigabe ist die Wahl je Umgebung. Die Handler stehen in `src/main/ipc/plugins/interactions/operations.ts`.
 *
 * Getrennt von `./index.ts` und über `./contract.ts` an die Daten gehängt, damit die Schemas nicht im Einstieg der
 * Oberfläche landen (`npm run budget`). Ohne `@valibot/to-json-schema`: Der Preload in der Sandbox lädt den Katalog.
 */
import * as v from 'valibot'
import { defineOperation, type AgentOperation, type OperationEffect } from '../../agent-api/define-operation'
import { docsPathOf } from '../../interactions/docs/paths'
import { counterSchema, cursorSchema, interactionIdSchema, localIdSchema } from '../../interactions/ids'
import { INTERACTION_STATES, MAX_WAIT_MS } from '../../interactions/interaction'
import { interactionInputSchemas, type InteractionTool } from '../../interactions/mcp'
import { inOperationWords, OPERATION_OF_TOOL } from '../../interactions/operation-names'
import type { INTERACTION_REASONS } from '../../interactions/reasons'
import { asObject } from '../../util/as-object'
import { contentFrame, TOOL_DESCRIPTIONS } from '../../interactions/tool-descriptions'

/** Die Gründe des Vertrags mit ihrer Klasse; `invalid_input` heißt in der Agenten-API `invalid-input`. */
const INTERACTION_OPERATION_REASONS = {
  unsupported: 'other',
  unauthorized: 'other',
  unavailable: 'other',
  conflict: 'conflict',
  expired: 'other',
  closed: 'other',
  limit_exceeded: 'other',
  check_failed: 'other'
} as const satisfies Record<Exclude<(typeof INTERACTION_REASONS)[number], 'invalid_input'>, 'conflict' | 'other'>

// Die Ausgaben prüfen den Kern und lassen weitere Felder durch: Titel, Verweis, Prüfbericht und Live-Felder kommen je
// nach Aufruf dazu, und ihre genaue Form steht im Vertrag.
const state = v.picklist(INTERACTION_STATES)
const position = { interactionId: interactionIdSchema, version: counterSchema, revision: counterSchema, state }
const event = v.looseObject({ sequence: counterSchema, eventId: v.string(), kind: v.string() })
/** Anlegen und Warten: der Stand mit dem nächsten Ereignis. */
const view = v.looseObject({ ...position, cursor: cursorSchema, event: v.optional(event) })
/** Der freigegebene Stand ohne Inhalt. */
const stored = v.looseObject({ ...position, sequence: cursorSchema, acknowledged: cursorSchema })
const entry = v.looseObject({ id: localIdSchema })

interface Described<Output extends v.GenericSchema> {
  effect: OperationEffect
  output: Output
  /** Wartet sie auf den Nutzer (`waitMs`)? */
  waits?: true
  publishedInput?: AgentOperation['publishedInput']
}

function operationOf<const T extends InteractionTool, Output extends v.GenericSchema>(
  tool: T,
  { effect, output, waits, publishedInput }: Described<Output>
) {
  return defineOperation({
    id: OPERATION_OF_TOOL[tool],
    useCase: 'ask-the-human-on-a-page',
    access: 'view',
    callers: 'own-runs',
    effect,
    needsApp: true,
    input: interactionInputSchemas[tool],
    output,
    reasons: INTERACTION_OPERATION_REASONS,
    description: inOperationWords(TOOL_DESCRIPTIONS[tool]),
    docsFor: (input, refusal) =>
      docsPathOf(tool, input, refusal.reason === 'invalid-input' ? { ...refusal, reason: 'invalid_input' } : refusal),
    ...(waits && { longestWaitMs: MAX_WAIT_MS }),
    ...(publishedInput && { publishedInput })
  })
}

export const interactionOperations = [
  operationOf('get_capabilities', {
    effect: 'read',
    output: v.looseObject({ contract: counterSchema, docs: counterSchema, tools: v.array(v.string()) })
  }),
  operationOf('create_interaction', {
    effect: 'write',
    output: view,
    waits: true,
    publishedInput: (derived) => ({
      ...derived,
      properties: { ...asObject(derived['properties']), content: contentFrame }
    })
  }),
  operationOf('update_interaction', { effect: 'write', output: stored }),
  operationOf('wait_for_response', { effect: 'read', output: view, waits: true }),
  operationOf('get_response', {
    // Mit `ackThrough` bestätigt sie Ereignisse.
    effect: 'write',
    output: v.looseObject({
      interactionId: interactionIdSchema,
      events: v.array(event),
      cursor: cursorSchema,
      acknowledged: cursorSchema
    })
  }),
  operationOf('get_state', { effect: 'read', output: stored }),
  operationOf('list_interactions', {
    effect: 'read',
    output: v.looseObject({ interactions: v.array(stored), next: v.optional(v.string()) })
  }),
  operationOf('close_interaction', { effect: 'write', output: stored }),
  operationOf('list_templates', {
    effect: 'read',
    // Vorlagen, oder mit `kind: "component"` eigene Komponenten.
    output: v.looseObject({ templates: v.optional(v.array(entry)), components: v.optional(v.array(entry)) })
  }),
  operationOf('get_template', {
    effect: 'read',
    output: v.looseObject({ id: localIdSchema, version: counterSchema, available: v.boolean() })
  }),
  operationOf('create_from_template', { effect: 'write', output: view, waits: true }),
  operationOf('get_docs', {
    effect: 'read',
    output: v.looseObject({ contract: counterSchema, docs: counterSchema, path: v.string() })
  }),
  operationOf('define_component', {
    effect: 'write',
    output: v.looseObject({
      componentId: localIdSchema,
      version: counterSchema,
      state: v.picklist(['valid', 'saved'])
    })
  })
] as const
