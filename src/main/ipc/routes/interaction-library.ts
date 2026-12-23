/**
 * Anfragen zu den eigenen Vorlagen (agent-driven-interactions/23; Q41, Q48): Bereinigungsvorschau und Speichern nur
 * für eine Frage der Umgebung des Fensters (mit Worktrees), sonst `unauthorized`. Gespeichert wird genau der Stand
 * der Vorschau: dieselbe Rechnung (`cleanTemplate`) über dieselbe Fassung; ist die Frage inzwischen weiter, `conflict`.
 * Auflisten und Vorschau brauchen keinen Agenten.
 */
import { interactionLibrary } from '../../../shared/contract/interaction-library'
import { refuse } from '../../../shared/interactions/reasons'
import { cleanPreview, cleanTemplate } from '../../../shared/interactions/templates/clean'
import type { ComponentLibrary, TemplateLibrary } from '../../interaction-mcp'
import type { WindowConnection } from '../../ports/connection'
import type { Disposable } from '../../ports/disposable'
import type { AppRouter } from '../sender'
import { ownedInteractions, type OwnedParts } from './interaction-owned'

interface LibraryRouteParts extends OwnedParts {
  library: TemplateLibrary
  /** Die Definitionen eigener Komponenten (Ticket 59, 60); ohne zeigt der Katalog keine. */
  components?: Pick<ComponentLibrary, 'definitionsOf'> | undefined
  /** Eine eigene Vorlage kam dazu oder ging weg. */
  changed(): void
}

/** Je ID alle Versionen aufsteigend, Titel der neuesten, in der Reihenfolge des ersten Speicherns (Q95: `own`). */
function componentRows(library: Pick<ComponentLibrary, 'definitionsOf'>, environment: string) {
  const rows = new Map<string, ReturnType<ComponentLibrary['definitionsOf']>>()
  for (const definition of library.definitionsOf(environment))
    rows.set(definition.id, [...(rows.get(definition.id) ?? []), definition])
  return [...rows].map(([id, definitions]) => {
    const sorted = definitions.toSorted((a, b) => a.version - b.version)
    return { id, title: sorted.at(-1)?.title ?? id, origin: 'own' as const, definitions: sorted }
  })
}

export function routeInteractionLibrary(router: AppRouter, parts: LibraryRouteParts): Disposable {
  const { library } = parts
  const owned = ownedInteractions(parts)
  const environmentOf = (sender: WindowConnection): string | undefined => parts.registry.environmentOf(sender)?.path
  return router.area(interactionLibrary, {
    list: async (_input, sender) => {
      const environment = environmentOf(sender)
      if (!environment) return { templates: [], rejected: [] }
      const listing = await library.list(environment)
      return {
        templates: listing.templates.map(({ id, version, origin, goal, title, content }) => ({
          id,
          version,
          origin,
          goal,
          title,
          contentType: content.type
        })),
        rejected: listing.rejected
      }
    },
    components: (_input, sender) => {
      const environment = environmentOf(sender)
      return { components: environment && parts.components ? componentRows(parts.components, environment) : [] }
    },
    preview: ({ interactionId }, sender) => {
      const interaction = owned(sender, interactionId)
      return interaction ? { version: interaction.version, ...cleanPreview(interaction) } : refuse('unauthorized')
    },
    save: async ({ interactionId, version, origin, name }, sender) => {
      const interaction = owned(sender, interactionId)
      const environment = environmentOf(sender)
      if (!interaction || !environment) return refuse('unauthorized')
      if (interaction.version !== version) return refuse('conflict', '/version')
      const draft = cleanTemplate(interaction, { origin, name, version: 1 })
      if ('reason' in draft) return draft
      const next = await library.nextVersion(environment, draft)
      if (typeof next !== 'number') return next
      const template = { ...draft, version: next }
      const saved = await library.save(environment, template)
      if (saved !== true) return saved
      parts.changed()
      return { id: template.id, version: template.version }
    },
    remove: async ({ id }, sender) => {
      const environment = environmentOf(sender)
      if (!environment) return refuse('unauthorized')
      const removed = await library.remove(environment, id)
      if (removed !== true) return removed
      parts.changed()
      return { id }
    }
  })
}
