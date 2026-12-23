/**
 * Der Katalog der Standardvorlagen vor dem Controller (agent-driven-interactions/13; Q43, Q68, Q90; vertrag.md
 * „Zusätze sind list_templates(query, scope), get_template(id, version), create_from_template(id, version, data,
 * requestKey)“). Er liest nur die Vorlagen aus `shared/interactions/templates/` und fragt kein Modell.
 *
 * - list_templates sucht nach dem Ziel des Nutzers (Entscheiden, Lernen, Prüfen) und nennt je Treffer Einsatzfall,
 *   Rückgabewert und ob dieser Controller die Vorlage gerade umsetzt (`available`, aus get_capabilities). Mit
 *   einer Anfrage empfiehlt er den besten Treffer (`recommended`).
 * - get_template verlangt die genaue Fassung und gibt Inhalt, ersetzbare Felder, Rückgabewert mit Beispiel und
 *   einen kopierbaren Aufruf von create_from_template.
 * - create_from_template baut daraus eine gewöhnliche Anlage und reicht sie als create_interaction weiter, durch
 *   die Veröffentlichungsprüfung (12) zum Controller; Form, Fachregeln, Umfang und Idempotenz prüfen dort dieselben
 *   Regeln. Ein Fehler im Inhalt zeigt auf `/data/…`.
 *
 * Eigene Vorlagen (Ticket 23, Q48): persönliche, Projekt- und Teamvorlagen der Umgebung des Aufrufers kommen aus
 * der Bibliothek (`template-library.ts`), geprüft bei jedem Lesen, und stehen nach denen der App; `scope` filtert nach
 * Herkunft. Sie laufen über denselben Weg wie die der App, ohne Sonderrechte.
 *
 * Alle übrigen Werkzeuge gehen unverändert an den Controller.
 */
import * as v from 'valibot'
import { interactionInputSchemas, type InteractionInput } from '../../shared/interactions/mcp'
import { resolveFraming } from '../../shared/interactions/purposes'
import { inputBreach, refuse } from '../../shared/interactions/reasons'
import { STANDARD_TEMPLATES, templateOf, type InteractionTemplate } from '../../shared/interactions/templates'
import { instantiateTemplate, pathInData } from '../../shared/interactions/templates/instantiate'
import { hasSearchWords, searchTemplates } from '../../shared/interactions/templates/search'
import type { InteractionAnswer, InteractionCaller, InteractionController } from '../ports/interaction-controller'
import type { TemplateLibrary } from './template-library'

/** Was der Controller laut get_capabilities umsetzt; fehlt etwas, gilt nichts als umgesetzt. */
const scopeSchema = v.object({
  purposes: v.array(v.string()),
  modes: v.array(v.string()),
  levels: v.array(v.string()),
  contentTypes: v.array(v.string())
})

type Scope = v.InferOutput<typeof scopeSchema>

const NOTHING: Scope = { purposes: [], modes: [], levels: [], contentTypes: [] }

/** Ob der Controller eine Anlage aus dieser Vorlage annimmt: Inhaltstyp, Zweck, Modus und Stufe. */
function availableIn(scope: Scope, template: InteractionTemplate): boolean {
  const framing = resolveFraming({ purpose: template.goal, mode: template.mode }, template.content.type)
  return (
    !('reason' in framing) &&
    scope.contentTypes.includes(template.content.type) &&
    scope.purposes.includes(framing.purpose) &&
    scope.modes.includes(framing.mode) &&
    scope.levels.includes(framing.level)
  )
}

/** Ein Treffer der Suche: alles, um zu wählen, ohne den Inhalt. */
const summaryOf = (template: InteractionTemplate, available: boolean) => ({
  id: template.id,
  version: template.version,
  origin: template.origin,
  goal: template.goal,
  title: template.title,
  useCase: template.useCase,
  contentType: template.content.type,
  available,
  returns: { kind: template.returns.kind, fields: template.returns.fields }
})

/** Die ersetzbaren Felder des Beispiels als `data` eines kopierbaren Aufrufs. */
const sampleData = (template: InteractionTemplate): Record<string, unknown> =>
  Object.fromEntries(
    template.fields.flatMap((field) => (field in template.content ? [[field, template.content[field]]] : []))
  )

interface CatalogParts {
  controller: InteractionController
  /** Die eigenen Vorlagen je Umgebung (Ticket 23); ohne kennt der Katalog nur die der App. */
  library?: Pick<TemplateLibrary, 'list' | 'versionsOf'> | undefined
}

export function createCatalog({ controller, library }: CatalogParts) {
  /** Alle Vorlagen, die der Aufrufer sehen darf: die der App, dann die eigenen seiner Umgebung (neueste Fassung). */
  async function templatesOf(caller: InteractionCaller): Promise<readonly InteractionTemplate[]> {
    if (!library) return STANDARD_TEMPLATES
    return [...STANDARD_TEMPLATES, ...(await library.list(caller.environmentId)).templates]
  }

  /** Die Vorlage mit genau dieser Fassung; eigene liest die Bibliothek neu und prüft sie dabei. */
  async function exactOf(caller: InteractionCaller, id: string, version: number) {
    const app = templateOf(id, version)
    if (!('reason' in app) || !library || app.path === '/version') return app
    const own = (await library.versionsOf(caller.environmentId)).filter((template) => template.id === id)
    if (own.length === 0) return app
    return own.find((template) => template.version === version) ?? refuse('unsupported', '/version')
  }

  async function scopeOf(caller: InteractionCaller, signal: AbortSignal): Promise<Scope> {
    const answer = await controller.call(caller, { tool: 'get_capabilities', input: {} }, signal)
    if ('reason' in answer) return NOTHING
    const read = v.safeParse(scopeSchema, answer.value)
    return read.success ? read.output : NOTHING
  }

  async function list(
    caller: InteractionCaller,
    input: InteractionInput<'list_templates'>,
    signal: AbortSignal
  ): Promise<InteractionAnswer> {
    if (input.majorVersion !== undefined && input.majorVersion !== 1) return refuse('unsupported', '/majorVersion')
    const scope = await scopeOf(caller, signal)
    const all = (await templatesOf(caller)).filter((template) => !input.scope || template.origin === input.scope)
    const found = searchTemplates(all, input)
    const best = hasSearchWords(input.query) ? found[0] : undefined
    return {
      value: {
        templates: found.map((template) => summaryOf(template, availableIn(scope, template))),
        ...(best && { recommended: { id: best.id, version: best.version, useCase: best.useCase } })
      }
    }
  }

  async function get(
    caller: InteractionCaller,
    input: InteractionInput<'get_template'>,
    signal: AbortSignal
  ): Promise<InteractionAnswer> {
    const template = await exactOf(caller, input.id, input.version)
    if ('reason' in template) return template
    const scope = await scopeOf(caller, signal)
    const { id, version } = template
    return {
      value: {
        ...summaryOf(template, availableIn(scope, template)),
        mode: template.mode,
        fields: [...template.fields],
        content: template.content,
        returns: template.returns,
        call: {
          name: 'create_from_template',
          arguments: { requestKey: `${id}-1`, id, version, data: sampleData(template) }
        }
      }
    }
  }

  async function create(
    caller: InteractionCaller,
    input: InteractionInput<'create_from_template'>,
    signal: AbortSignal
  ): Promise<InteractionAnswer> {
    const template = await exactOf(caller, input.id, input.version)
    if ('reason' in template) return template
    const made = instantiateTemplate(template, input)
    if ('reason' in made) return made
    const read = v.safeParse(interactionInputSchemas.create_interaction, made)
    if (!read.success) return inputBreach(read.issues)
    const answer = await controller.call(caller, { tool: 'create_interaction', input: read.output }, signal)
    if ('reason' in answer) {
      const path = pathInData(answer.path)
      return { ...answer, ...(path !== undefined && { path }) }
    }
    return { value: { ...answer.value, template: { id: template.id, version: template.version } } }
  }

  const call: InteractionController['call'] = (caller, request, signal) => {
    if (request.tool === 'list_templates') return list(caller, request.input, signal)
    if (request.tool === 'get_template') return get(caller, request.input, signal)
    if (request.tool === 'create_from_template') return create(caller, request.input, signal)
    return controller.call(caller, request, signal)
  }

  return { call }
}
