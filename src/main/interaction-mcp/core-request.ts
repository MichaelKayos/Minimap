/**
 * Welche Werkzeuge der Controller selbst bedient. Katalog (Ticket 13, `catalog.ts`), get_docs (Ticket 14, `docs.ts`)
 * und eigene Komponenten (Ticket 59, `components.ts`) stehen in der App vor ihm; bei ihm kommen sie nicht an.
 */
import type { InteractionRequest, InteractionTool } from '../../shared/interactions/mcp'

const FRONT_TOOLS = [
  'list_templates',
  'get_template',
  'create_from_template',
  'get_docs',
  'define_component'
] as const satisfies readonly InteractionTool[]

type FrontTool = (typeof FRONT_TOOLS)[number]

/** Ein Aufruf, den der Controller selbst beantwortet. */
type CoreRequest = Exclude<InteractionRequest, { tool: FrontTool }>

export const isCoreRequest = (request: InteractionRequest): request is CoreRequest =>
  !FRONT_TOOLS.some((tool) => tool === request.tool)
