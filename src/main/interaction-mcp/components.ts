/**
 * Eigene Komponenten vor dem Katalog (agent-driven-interactions/59; E12, Q90; komponenten.md „Definition prüfen und
 * speichern“). Ein Werkzeug für alle Definitionen, keine neuen Werkzeuge je Definition:
 *
 * - define_component `validate` prüft Form, doppelte IDs und den Bestand (gleiche Version, anderer Inhalt ist
 *   `conflict`) und hinterlässt nichts; `save` prüft genauso und speichert unveränderlich im Bereich der Umgebung
 *   des Aufrufers. Die Eingabe kennt weder Herkunft noch Ziel: Ein Agent kann nur in diesen lokalen Bereich
 *   schreiben, nie ins Repository und nie in den persönlichen Bereich des Nutzers.
 * - list_templates mit `kind: "component"` nennt nur die Definitionen dieser Umgebung mit ID, Titel, Herkunft, neuester
 *   und allen Versionen; get_template mit derselben Art und genauer Version gibt die Definition ohne Antworten.
 *   Unbekannt und unsichtbar sind dasselbe: `unsupported`.
 * - `available` sagt wie im Katalog, ob dieser Controller den Inhaltstyp `component` gerade anlegt (get_capabilities).
 *
 * Alle übrigen Aufrufe gehen unverändert weiter.
 */
import { readDefinition, type ComponentDefinition } from '../../shared/interactions/components/definition'
import type { InteractionInput } from '../../shared/interactions/mcp'
import { refuse } from '../../shared/interactions/reasons'
import { normalizeSearch } from '../../shared/interactions/templates/search'
import { isRecord } from '../../shared/util/as-object'
import type { InteractionAnswer, InteractionCaller, InteractionController } from '../ports/interaction-controller'
import { COMPONENT_ORIGIN, writeKeyOf, type ComponentLibrary } from './component-library'

/** Was eine Antwort auf eine Komponente trägt, für Agenten (komponenten.md, Beispiel der Nutzlast). */
const RETURNS = 'answer event payload {componentId, version, values}: values keyed by field ID, only confirmed fields'

interface ComponentParts {
  controller: InteractionController
  library: Pick<ComponentLibrary, 'definitionsOf' | 'check' | 'save'>
}

/** Je ID die neueste Version und alle Versionen aufsteigend, in der Reihenfolge des ersten Speicherns. */
function byId(definitions: readonly ComponentDefinition[]) {
  const rows = new Map<string, { latest: ComponentDefinition; versions: number[] }>()
  for (const definition of definitions) {
    const row = rows.get(definition.id)
    if (!row) rows.set(definition.id, { latest: definition, versions: [definition.version] })
    else {
      row.versions = [...row.versions, definition.version].sort((a, b) => a - b)
      if (row.latest.version < definition.version) row.latest = definition
    }
  }
  return [...rows.values()]
}

/** Trifft die Suche: jedes Wort der Anfrage steht in ID oder Titel. */
function matches(definition: ComponentDefinition, query: string | undefined): boolean {
  const words = normalizeSearch(query ?? '')
    .split(/\s+/)
    .filter((word) => word !== '')
  const haystack = normalizeSearch(`${definition.id} ${definition.title}`)
  return words.every((word) => haystack.includes(word))
}

export function createComponents({ controller, library }: ComponentParts): InteractionController {
  /** Ob der Controller laut get_capabilities den Inhaltstyp `component` anlegt; ohne Antwort nicht. */
  async function creatable(caller: InteractionCaller, signal: AbortSignal): Promise<boolean> {
    const answer = await controller.call(caller, { tool: 'get_capabilities', input: {} }, signal)
    if ('reason' in answer || !isRecord(answer.value)) return false
    const types = answer.value['contentTypes']
    return Array.isArray(types) && types.includes('component')
  }

  function define(caller: InteractionCaller, input: InteractionInput<'define_component'>): InteractionAnswer {
    const read = readDefinition(input.definition, '/definition')
    if ('reason' in read) return read
    const { definition } = read
    const checked =
      input.action === 'save'
        ? library.save(caller.environmentId, writeKeyOf(caller, input.requestKey), definition)
        : library.check(caller.environmentId, definition)
    if (checked !== true) return checked
    return {
      value: {
        componentId: definition.id,
        version: definition.version,
        state: input.action === 'save' ? 'saved' : 'valid'
      }
    }
  }

  async function list(
    caller: InteractionCaller,
    input: InteractionInput<'list_templates'>,
    signal: AbortSignal
  ): Promise<InteractionAnswer> {
    if (input.majorVersion !== undefined && input.majorVersion !== 1) return refuse('unsupported', '/majorVersion')
    if (input.scope !== undefined && input.scope !== COMPONENT_ORIGIN) return { value: { components: [] } }
    const available = await creatable(caller, signal)
    const rows = byId(library.definitionsOf(caller.environmentId)).filter(({ latest }) => matches(latest, input.query))
    return {
      value: {
        components: rows.map(({ latest, versions }) => ({
          id: latest.id,
          title: latest.title,
          origin: COMPONENT_ORIGIN,
          version: latest.version,
          versions,
          available
        }))
      }
    }
  }

  async function get(
    caller: InteractionCaller,
    input: InteractionInput<'get_template'>,
    signal: AbortSignal
  ): Promise<InteractionAnswer> {
    const versions = library.definitionsOf(caller.environmentId).filter((definition) => definition.id === input.id)
    if (versions.length === 0) return refuse('unsupported', '/id')
    const definition = versions.find((each) => each.version === input.version)
    if (!definition) return refuse('unsupported', '/version')
    return {
      value: {
        kind: 'component',
        id: definition.id,
        version: definition.version,
        origin: COMPONENT_ORIGIN,
        title: definition.title,
        available: await creatable(caller, signal),
        definition,
        returns: RETURNS
      }
    }
  }

  const call: InteractionController['call'] = (caller, request, signal) => {
    if (request.tool === 'define_component') return Promise.resolve(define(caller, request.input))
    if (request.tool === 'list_templates' && request.input.kind === 'component')
      return list(caller, request.input, signal)
    if (request.tool === 'get_template' && request.input.kind === 'component') return get(caller, request.input, signal)
    return controller.call(caller, request, signal)
  }

  return { call }
}
