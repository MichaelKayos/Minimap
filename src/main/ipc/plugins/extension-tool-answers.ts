/**
 * Die Antworten der Werkzeuge „extensions“ im Kern (erweiterungen/17, Q35, Q36, Architektur §10; geteilt in
 * erweiterungen/32). Grants, Pipe und Token gehören der Kern-Erweiterung „Erweiterungs-Entwicklung“
 * (`./extension-development/tools-gateway.ts`); sie fragt hier mit dem Grant einer Session. Der MCP-Endpunkt und die
 * Schleife von Ollama fragen ohne Grant (`atEndpoint`). Beide Wege haben dieselben Regeln:
 *
 * - `status` und `reload` wirken nur, wenn der Ordner der Erweiterung der Entwicklungsordner ist, den der Nutzer
 *   wählte (Q36, erweiterungen/13); ohne Anbieter von `trust-exemption` (Erweiterung aus) `switched-off`. `reload`
 *   liest die Liste neu, gleicht den Erweiterungs-Host ab (`refresh`) und sagt es den Fenstern (`reloaded`).
 * - `events` liefert die eigenen Ereignisse der laufenden Erweiterungen (`readyManifests`, erweiterungen/16). `since`
 *   liest für `events_since` aus dem Journal nach (architecture/126), nur zum Lesen: über `readEvents`, das `routeAll`
 *   mit dem Katalog zur Laufzeit anschließt (`connectEvents`), damit nichts einer abgeschalteten Erweiterung
 *   herauskommt. Vor dem Anschluss ist die Antwort `app-not-running`.
 * - **Am MCP-Endpunkt** (mcp-server/04, Q18): Die eine Erweiterung ist die, deren Ordner der Nutzer als
 *   Entwicklungsordner gewählt hat, und nur, wenn er zur Umgebung aus `X-Minimap-Folder` gehört
 *   (`<umgebung>/.minimap/extensions/<id>/`) oder in den Nutzerdaten liegt (`atEndpoint`).
 *
 * Vertrauen setzt hier nichts: Nach einem Bau ändert sich der Hash, und das Fenster fragt neu (Q7, Q36).
 */
import { createHash } from 'node:crypto'
import * as v from 'valibot'
import type { AbsolutePath, EventId } from '../../../shared/brands'
import type { CoreEvent } from '../../../shared/contract/events'
import { instanceKeyOf, type UserExtension } from '../../../shared/extension-api/discover'
import type { ExtensionManifest } from '../../../shared/extension-api/manifest'
import { ownEventCatalog } from '../../../shared/extension-tools/catalog'
import type { EventsSinceQuery } from '../../../shared/extension-tools/events-since'
import { sinceKeep, sincePage } from '../../../shared/extension-tools/events-since-page'
import { extensionTarget, type ExtensionToolAnswer, type GatewayRequest } from '../../../shared/extension-tools/tools'
import { samePath, type PathPlatform } from '../../../shared/path-containment'
import type { FailureReason } from '../../../shared/plugins/failure'
import { pathRulesFor } from '../../platform'
import type { EventJournal } from '../../ports/event-journal'
import type { StoredGrant } from '../../ports/extension-profile'

interface Options {
  /** `userData/extensions`. */
  userFolder: AbsolutePath
  /** Der Lader der Nutzer-Erweiterungen (`UserExtensions`). */
  extensions: {
    list(environment?: AbsolutePath, options?: { remember?: boolean }): Promise<UserExtension[]>
    readyManifests(): ExtensionManifest[]
  }
  /** Die Aufsicht des Erweiterungs-Hosts (`ExtensionHost`). */
  supervisor: { failures(): ReadonlyMap<string, FailureReason>; refresh(): Promise<void>; forget(id: string): void }
  /** Der Entwicklungsordner, den der Nutzer im Entwicklermodus wählte (erweiterungen/13); ohne keiner. */
  developmentFolder(): AbsolutePath | undefined
  /**
   * Ob die Erweiterungs-Entwicklung läuft (erweiterungen/32); ohne Angabe immer. Aus, antworten `reload` und
   * `status` mit `switched-off`.
   */
  running?(): boolean
  /** Nach `reload`: Die Fenster lesen die Liste neu und laden das Renderer-Bündel frisch (erweiterungen/13). */
  reloaded?(id: string): void
  platform: PathPlatform
}

/** Die eine Erweiterung am MCP-Endpunkt: ihr Ordner und wie die Werkzeuge den Kern fragen. */
interface EndpointTarget {
  readonly folder: string
  ask(op: GatewayRequest['op'], since?: EventsSinceQuery): Promise<ExtensionToolAnswer>
}

/** Liest das Journal nach dem Cursor (ohne: ab dem ältesten), nur was zum Katalog zur Laufzeit gehört und `keep` will. */
type ReadEvents = (
  cursor: EventId | undefined,
  keep: (event: CoreEvent) => boolean
) => ReturnType<EventJournal['since']>

/** Ein Grant: die Umgebung, in der die Session startete, und die eine Erweiterung, die sie baut. */
export type { StoredGrant }

export interface ExtensionToolAnswers {
  /** Die Antwort auf eine Frage einer Session mit Grant (über die Pipe der Erweiterungs-Entwicklung). */
  answer(grant: StoredGrant, op: GatewayRequest['op'], since?: EventsSinceQuery): Promise<ExtensionToolAnswer>
  /** Der Ordner der Erweiterung eines Grants, nach den Pfadregeln der Plattform. */
  folderOf(grant: StoredGrant): string
  /** Ein fester Schlüssel je Grant, für die Dateien unter den Nutzerdaten (`ext-<hash>`). */
  keyOf(grant: StoredGrant): string
  /** Die eine Erweiterung für einen Client am MCP-Endpunkt in `environment` (einer offenen Umgebung). */
  atEndpoint(environment: AbsolutePath): EndpointTarget | { reason: 'not-development-folder' }
  /** Schließt `events_since` an das Journal an, sobald der Katalog zur Laufzeit steht (`routeAll`). */
  connectEvents(read: ReadEvents): void
}

export function createExtensionToolAnswers(options: Options): ExtensionToolAnswers {
  const { platform } = options
  /** Ordner nach den Regeln von `platform`, wie `containsPath` sie vergleicht, nicht nach denen des Rechners. */
  const { join, basename } = pathRulesFor(platform)
  let readEvents: ReadEvents | undefined

  const folderOf = ({ environment, target }: StoredGrant): string =>
    target.place === 'user'
      ? join(options.userFolder, target.id)
      : join(environment, '.minimap', 'extensions', target.id)

  const keyOf = (grant: StoredGrant): string =>
    `ext-${createHash('sha256').update(`${grant.environment}\0${grant.target.place}\0${grant.target.id}`).digest('hex').slice(0, 32)}`

  async function statusOf(grant: StoredGrant): Promise<ExtensionToolAnswer> {
    // Ohne Fenster des Ordners merkt sich der Lader nichts (erweiterungen/12): Die Werkzeuge fragen nur.
    const listed = await options.extensions.list(grant.environment, { remember: false })
    const found = listed.find(({ id, place }) => id === grant.target.id && place === grant.target.place)
    if (!found) return { reason: 'not-found' }
    const failure = found.state.kind === 'ready' ? options.supervisor.failures().get(instanceKeyOf(found)) : undefined
    const state = failure ? { kind: 'failed', reason: failure } : found.state
    return { ok: true, result: { id: found.id, place: found.place, state } }
  }

  /** Nachlesen für `events_since`: nur zum Lesen, ohne Entwicklungsordner wie `events`. */
  async function since(query: EventsSinceQuery | undefined): Promise<ExtensionToolAnswer> {
    if (!query) return { reason: 'invalid-input' }
    if (!readEvents) return { reason: 'app-not-running' }
    return sincePage(await readEvents(query.cursor, sinceKeep(query)), query)
  }

  async function answerFor(
    grant: StoredGrant,
    op: GatewayRequest['op'],
    query?: EventsSinceQuery
  ): Promise<ExtensionToolAnswer> {
    if (op === 'events') return { ok: true, result: ownEventCatalog(options.extensions.readyManifests()) }
    if (op === 'since') return since(query)
    if (options.running?.() === false) return { reason: 'switched-off' }
    const development = options.developmentFolder()
    // Genau der Ordner dieser Erweiterung (erweiterungen/13), nie ein Ordner darüber.
    if (!development || !samePath(development, folderOf(grant), platform)) return { reason: 'not-development-folder' }
    if (op === 'reload') {
      // Neu laden versucht es neu: Ein Fehlschlag von vorher gilt nicht mehr (erweiterungen/13).
      options.supervisor.forget(grant.target.id)
      const status = await statusOf(grant)
      await options.supervisor.refresh()
      options.reloaded?.(grant.target.id)
      return status
    }
    return statusOf(grant)
  }

  /** Der Entwicklungsordner als Grant für `environment`, wenn er genau der Ordner einer Erweiterung dort ist. */
  function developmentGrant(environment: AbsolutePath): StoredGrant | undefined {
    const development = options.developmentFolder()
    if (!development) return undefined
    const id = basename(development)
    for (const place of ['folder', 'user'] as const) {
      const target = v.safeParse(extensionTarget, { id, place })
      const grant = target.success ? { environment, target: target.output } : undefined
      if (grant && samePath(development, folderOf(grant), platform)) return grant
    }
    return undefined
  }

  return {
    answer: answerFor,
    folderOf,
    keyOf,
    atEndpoint(environment) {
      const grant = developmentGrant(environment)
      if (!grant) return { reason: 'not-development-folder' }
      return { folder: folderOf(grant), ask: (op, query) => answerFor(grant, op, query) }
    },
    connectEvents(read) {
      readEvents = read
    }
  }
}
