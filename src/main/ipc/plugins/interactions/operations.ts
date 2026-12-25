/**
 * Die Handler der Operationen der Interaktionsseiten (agenten-zugriff/26, ADR 0047): Jede ruft das Werkzeug des
 * früheren Servers `minimap-interactions`, das sie ersetzt, am `agentController` in `./parts.ts`, mit dem
 * Aufrufer aus dem Token des Tors. Der Name des Werkzeugs bleibt dabei der alte: Er gehört zur Idempotenz des
 * `requestKey`, und ein wiederholter Aufruf findet so dieselbe Seite. Texte von Minimap selbst (Doku, Fähigkeiten,
 * Beispielaufruf) nennen die Namen des Servers `minimap`, Inhalte des Nutzers gehen unverändert durch.
 */
import type { Caller } from '../../../../shared/agent-api/caller'
import type { AbsolutePath } from '../../../../shared/brands'
import { INTERACTION_TOOLS, type InteractionRequest, type InteractionTool } from '../../../../shared/interactions/mcp'
import {
  inOperationWords,
  newToolName,
  OPERATION_OF_TOOL,
  valueInOperationWords
} from '../../../../shared/interactions/operation-names'
import type { Refusal } from '../../../../shared/interactions/reasons'
import { SKILL_INSTRUCTIONS } from '../../../../shared/interactions/tool-descriptions'
import type { interactionOperations } from '../../../../shared/plugins/interactions/operations'
import { asObject, isRecord } from '../../../../shared/util/as-object'
import { callerScope, type OperationHandler, type OperationHandlers } from '../../../agent-api'
import { agentRefusal, createInteractionSettings } from '../../../interaction-mcp'
import type { InteractionCaller, InteractionController } from '../../../ports/interaction-controller'
import type { InteractionProfile } from '../../../ports/interaction-profile'
import type { Settings } from '../../../settings'
import type { OperationsOn } from '../core-operations'

/** Der Besitzer der Fragen aus dem Token des Laufs: `claude:<Session>` oder `codex:<Session>`. */
function interactionCallerOf(caller: Caller): InteractionCaller | undefined {
  if (caller.kind !== 'minimap-agent' || !caller.run || caller.sessionId === undefined) return undefined
  const { provider, workdir, runId } = caller.run
  return { environmentId: caller.environment, workdir, principal: provider, sessionId: caller.sessionId, runId }
}

/** Eine Ablehnung des Controllers mit Feld, Regel und Prüfbericht in der Hülle der Agenten-API. */
function refusalOf({ reason, path, rule, check }: Refusal) {
  const detail = { ...(path !== undefined && { path }), ...(rule && { rule }), ...(check && { check }) }
  return {
    reason: reason === 'invalid_input' ? ('invalid-input' as const) : reason,
    ...(Object.keys(detail).length > 0 && { detail })
  }
}

/** Was Minimap in einer Antwort selbst schreibt, in den Namen des Servers `minimap`. */
function inNewNames(tool: InteractionTool, value: object): object {
  if (tool === 'get_docs') return asObject(valueInOperationWords(value))
  if (tool === 'get_capabilities') return { ...value, tools: INTERACTION_TOOLS.map(newToolName) }
  const call = tool === 'get_template' && 'call' in value ? value.call : undefined
  return isRecord(call) ? { ...value, call: { ...call, name: newToolName('create_from_template') } } : value
}

const handlerOf = (controller: InteractionController, tool: InteractionTool): OperationHandler => ({
  scope: callerScope,
  async run({ caller, input, signal }) {
    const owner = interactionCallerOf(caller)
    if (!owner) return { reason: 'no-access' }
    // Das Tor hat die Eingabe mit dem Schema genau dieses Werkzeugs geprüft (`interactionInputSchemas`).
    const request = { tool, input } as InteractionRequest
    const answer = agentRefusal(request) ?? (await controller.call(owner, request, signal))
    return 'reason' in answer ? refusalOf(answer) : { ok: true, value: inNewNames(tool, answer.value) }
  }
})

/** Je Operation der Handler ihres Werkzeugs. */
export const interactionHandlers = (
  controller: InteractionController
): OperationHandlers<typeof interactionOperations> =>
  // Aus derselben Tabelle wie die Operationen; den Wert prüft das Tor nach dem Ausgabeschema.
  Object.fromEntries(
    INTERACTION_TOOLS.map((tool) => [OPERATION_OF_TOOL[tool], handlerOf(controller, tool)])
  ) as OperationHandlers<typeof interactionOperations>

/** Was die Wahl je Umgebung liest: nur Teile des Kerns, damit eine Liste der Werkzeuge die Erweiterung nicht startet. */
interface SwitchParts {
  interactionProfile: Pick<InteractionProfile, 'settings'>
  settings: Pick<Settings, 'get' | 'onSet'>
}

const enabledIn = ({ interactionProfile, settings }: SwitchParts, environment: AbsolutePath): boolean =>
  createInteractionSettings(interactionProfile.settings, () => settings.get('interactionsDefault')).enabled(environment)

/** Operationen und Anweisung folgen der Wahl je Umgebung und der Vorgabe (Q75, Q92), der Skill seinem Schalter (Q49). */
export const interactionsOn: OperationsOn<SwitchParts> = {
  enabled: enabledIn,
  onChange({ interactionProfile, settings }, listener) {
    const chosen = interactionProfile.settings.onChange(listener)
    const unlisten = settings.onSet((key) => {
      if (key === 'interactionsDefault') listener()
    })
    return {
      dispose() {
        chosen.dispose()
        unlisten()
      }
    }
  },
  instructions: ({ settings }) => (settings.get('interactionsSkill') ? inOperationWords(SKILL_INSTRUCTIONS) : undefined)
}
