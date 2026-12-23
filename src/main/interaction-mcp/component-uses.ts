/**
 * Verwendungen eigener Komponenten vor dem Controller (agent-driven-interactions/60; E12, komponenten.md „Mit neuen
 * Daten verwenden“): create_interaction und update_interaction mit `content.type: "component"` nennen nur
 * `componentId`, `version` und `inputs.subject`. Diese Schicht sucht die Definition genau dieser Version im Bereich
 * der Verbindung (`component-library.ts`, Umgebung des Aufrufers) und legt sie als `definition` in den Inhalt, bevor
 * Veröffentlichungsprüfung und Controller ihn wie jeden Kurztyp prüfen und speichern (`quick/component.ts`).
 *
 * - Keine stille Umstellung auf die neueste Version: Eine unbekannte ID oder Version, auch die einer anderen
 *   Umgebung, ist geschlossen `unsupported` an `/content/componentId` bzw. `/content/version`.
 * - Eine mitgeschickte `definition` ist `unknown_field`: Felder, Antworten oder Rechte kommen nie vom Aufruf.
 * - Jede Verwendung ist eine eigene Anlage mit eigener interactionId und leerem Entwurf; der gespeicherte Inhalt
 *   hält die Definition fest, eine neue Version ändert keine bestehende Verwendung.
 * - get_capabilities nennt `component`, weil der Typ registriert ist und sein Baustein im Rahmen existiert
 *   (`quick/index.ts`, `QuickBlock.vue`); so wird `available` im Katalog wahr. Ohne diese Schicht nimmt der
 *   Controller nur einen schon aufgelösten Inhalt an.
 *
 * Alle übrigen Aufrufe gehen unverändert weiter.
 */
import * as v from 'valibot'
import type { ComponentDefinition } from '../../shared/interactions/components/definition'
import type { InteractionRequest } from '../../shared/interactions/mcp'
import { componentUseEntries } from '../../shared/interactions/quick/component'
import { breach, inputBreach, refuse, type Refusal } from '../../shared/interactions/reasons'
import { isRecord } from '../../shared/util/as-object'
import type { InteractionAnswer, InteractionCaller, InteractionController } from '../ports/interaction-controller'
import type { ComponentLibrary } from './component-library'

const useSchema = v.strictObject(componentUseEntries)

interface ComponentUseParts {
  controller: InteractionController
  library: Pick<ComponentLibrary, 'definitionsOf'>
}

/** Ob ein Inhalt eine Verwendung meint. */
const isUse = (content: unknown): content is Record<string, unknown> =>
  isRecord(content) && content['type'] === 'component'

export function createComponentUses({ controller, library }: ComponentUseParts): InteractionController {
  /** Die Definition genau dieser ID und Version in der Umgebung des Aufrufers; sonst der geschlossene Grund. */
  function definitionOf(
    caller: InteractionCaller,
    id: string,
    version: number
  ): ComponentDefinition | Refusal<'unsupported'> {
    const versions = library.definitionsOf(caller.environmentId).filter((definition) => definition.id === id)
    if (versions.length === 0) return refuse('unsupported', '/content/componentId')
    return versions.find((definition) => definition.version === version) ?? refuse('unsupported', '/content/version')
  }

  /** Der gespeicherte Inhalt einer Verwendung: der Aufruf und die gefundene Definition. */
  function resolved(caller: InteractionCaller, content: Record<string, unknown>) {
    if (Object.hasOwn(content, 'definition')) return breach('/content/definition', 'unknown_field')
    const use = v.safeParse(useSchema, content)
    if (!use.success) return inputBreach(use.issues, '/content')
    const definition = definitionOf(caller, use.output.componentId, use.output.version)
    return 'reason' in definition ? definition : { content: { ...use.output, definition } }
  }

  /** Der Aufruf mit aufgelöster Verwendung; ohne Verwendung unverändert. */
  function withDefinition(
    caller: InteractionCaller,
    request: InteractionRequest
  ): InteractionRequest | Refusal<'unsupported' | 'invalid_input'> {
    if (request.tool !== 'create_interaction' && request.tool !== 'update_interaction') return request
    if (!isUse(request.input.content)) return request
    const use = resolved(caller, request.input.content)
    if ('reason' in use) return use
    if (request.tool === 'create_interaction') return { tool: request.tool, input: { ...request.input, ...use } }
    return { tool: request.tool, input: { ...request.input, ...use } }
  }

  const call: InteractionController['call'] = async (caller, request, signal): Promise<InteractionAnswer> => {
    const next = withDefinition(caller, request)
    return 'reason' in next ? next : controller.call(caller, next, signal)
  }

  return { call }
}
