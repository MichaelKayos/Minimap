/**
 * Die acht Kernwerkzeuge für `tools/list` (vertrag.md): Beschreibung für den
 * Agenten und das Eingabeschema, abgeleitet aus den Valibot-Schemas des
 * Vertrags. Was JSON Schema nicht ausdrückt (Marke, Prüffunktion), prüft das
 * Gateway beim Aufruf mit demselben Valibot-Schema.
 */
import { toJsonSchema } from '@valibot/to-json-schema'
import { INTERACTION_TOOLS, interactionInputSchemas, type InteractionTool } from '../../../shared/interactions/mcp'

const DESCRIPTIONS: Readonly<Record<InteractionTool, string>> = {
  get_capabilities: 'Purposes, modes, levels, limits and tools this Minimap supports. Call once before the first page.',
  create_interaction:
    'Show the user an interactive page (question, quiz, report) in Minimap. Needs requestKey and content; returns interactionId, version, state and cursor. With waitMs the first answer may come back directly.',
  update_interaction:
    'Publish a new full content version of your interaction, based on the version you showed (baseVersion). A changed version needs a new confirmation.',
  wait_for_response:
    'Wait up to waitMs (at most 30000) for the next released event after afterSequence. Returns the event, or pending with an unchanged cursor. pending does not end the question. Reading confirms nothing: after you processed the event, call get_response with ackThrough set to its sequence, or the user keeps seeing the answer as not delivered.',
  get_response:
    'Read all released events after afterSequence in order. Always set ackThrough to the last sequence you processed without gaps; only that marks answers as delivered to you.',
  get_state: 'The released state of your interaction: version, revision, state and last sequence.',
  list_interactions: 'Your own visible interactions, optionally by state, one page at a time.',
  close_interaction: 'Close your interaction with a reason from the fixed catalog. Closing never means the user agreed.'
}

export const interactionToolDescriptors = INTERACTION_TOOLS.map((name) => ({
  name,
  description: DESCRIPTIONS[name],
  inputSchema: toJsonSchema(interactionInputSchemas[name], {
    typeMode: 'input',
    errorMode: 'throw',
    ignoreActions: ['brand', 'check', 'safe_integer', 'iso_timestamp']
  })
}))
