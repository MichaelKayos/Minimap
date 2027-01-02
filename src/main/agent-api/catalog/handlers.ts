/**
 * Die Handler von `catalog.list` und `catalog.describe` (agenten-zugriff/39). Welche Operationen es für den Aufrufer
 * gibt, sagt allein das Tor (`AgentApiGate.available`); `catalog.describe` sucht nur darin. Eine unbekannte Kennung,
 * eine nur für eigene Läufe und eine Operation einer ausgeschalteten Erweiterung sind darum dieselbe Antwort
 * `not-found`. Kein Handler fragt das Register der Zugriffe.
 */
import type { Caller } from '../../../shared/agent-api/caller'
import { AGENT_OPERATIONS } from '../../../shared/agent-api/catalog'
import {
  AGENT_API_REASONS,
  findOperation,
  reasonClass,
  type AgentOperation,
  type OperationCatalog
} from '../../../shared/agent-api/define-operation'
import {
  catalogDescriptionOf,
  catalogEntryOf,
  publishedSchemasOf,
  type PublishedSchemas
} from '../../../shared/agent-api/mcp-face'
import type { catalogDescribe, catalogList } from '../../../shared/agent-api/operations/find-out-what-minimap-can-do'
import { reasonWords } from '../../../shared/agent-api/reason-words'
import { messages } from '../../../shared/i18n/current'
import { callerScope, type OperationHandler } from '../gate'

export interface CatalogHandlerParts {
  catalog: {
    /** Was dieser Aufrufer gerade sieht (`AgentApiGate.available`). */
    available(caller: Caller): OperationCatalog
  }
}

const entryOf = (operation: AgentOperation) => ({
  ...catalogEntryOf(operation),
  description: catalogDescriptionOf(AGENT_OPERATIONS, operation)
})
type Entry = ReturnType<typeof entryOf>

/** Eine Operation als Text: Kennung, Art, Wirkung, Stufe und die Merkmale, die sie hat, darunter die Beschreibung. */
function textOf(entry: Entry): string {
  const { agentAccess, agentCatalog } = messages()
  const { traits } = agentCatalog
  const words = [
    entry.id,
    agentCatalog.kinds[entry.kind],
    agentCatalog.effects[entry.effect],
    agentAccess.levels[entry.access],
    ...(entry.humanOnly ? [traits.humanOnly] : []),
    ...(entry.mcpTool ? [traits.mcpTool] : []),
    ...(entry.stability === 'stable' ? [traits.stable] : []),
    ...(entry.destructive ? [traits.destructive] : [])
  ]
  return `${words.join(' · ')}\n  ${entry.description}`
}

/** Was eine Antwort ohne Schema der Ausgabe sagt, damit niemand es still vermisst (agent-experience/03). */
const OUTPUT_ON_REQUEST = 'The schema of the answer comes with "output": true.'

/** Jeder Grund, den die Operation geben kann, zuerst ihre eigenen, mit seiner Klasse. */
const reasonsOf = (operation: AgentOperation) =>
  Object.fromEntries(
    [...Object.keys(operation.reasons), ...AGENT_API_REASONS].map((reason) => [
      reason,
      reasonClass([operation], reason)
    ])
  )

export function catalogHandlers({ catalog }: CatalogHandlerParts) {
  const list: OperationHandler<typeof catalogList> = {
    scope: callerScope,
    async run({ caller }) {
      const operations = catalog.available(caller).map(entryOf)
      return { ok: true, value: { operations }, text: operations.map(textOf).join('\n') }
    }
  }
  const describe: OperationHandler<typeof catalogDescribe> = {
    scope: callerScope,
    async run({ caller, input }) {
      const operation = findOperation(catalog.available(caller), input.operation)
      if (!operation) return { reason: 'not-found' }
      const entry = entryOf(operation)
      const { input: expected, ...answers } = publishedSchemasOf(operation)
      const schemas = { input: expected, ...(input.output && answers) }
      const reasons = reasonsOf(operation)
      const words = reasonWords(messages())
      const { fields } = messages().agentCatalog
      const text = [
        textOf(entry),
        ...(Object.keys(schemas) as (keyof PublishedSchemas)[]).flatMap((field) =>
          schemas[field] ? [`${fields[field]}: ${JSON.stringify(schemas[field])}`] : []
        ),
        `${fields.reasons}: ${Object.keys(reasons)
          .map((reason) => `${words[reason] ?? reason} (${reason})`)
          .join(', ')}`,
        ...(input.output ? [] : [messages().agentCatalog.outputOnRequest])
      ]
      return {
        ok: true,
        value: { ...entry, ...schemas, reasons, ...(!input.output && { next: OUTPUT_ON_REQUEST }) },
        text: text.join('\n')
      }
    }
  }
  return { 'catalog.list': list, 'catalog.describe': describe } as const
}
