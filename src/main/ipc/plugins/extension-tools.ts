/**
 * Das Gateway der Werkzeuge „extensions“ im Kern (erweiterungen/17, Q35, Q36, Architektur §10).
 *
 * - **Grant:** Startet eine Session mit dem Werkzeugsatz (Vorlage „Neue Erweiterung“ oder Freigabe des Nutzers für
 *   diese Session, erweiterungen/13), bekommt sie einen Grant für genau eine Erweiterung: ihren Ordner
 *   (`.minimap/extensions/<id>/` der Umgebung oder `userData/extensions/<id>/`). Zwei Dateien unter den Nutzerdaten:
 *   die für `--mcp-config` (Server, Ordner, Pfad der zweiten) und die des Grants (Pipe und Token dieses Laufs).
 *   Grants stehen in `extension-tools.json`; nach einem Start der App schreibt `resume` beide Dateien neu, mit neuem
 *   Token. Ein altes Token gilt nicht mehr.
 * - **Fragen:** Je Verbindung eine Zeile `{ token, op }`. `status` und `reload` wirken nur, wenn der Ordner der
 *   Erweiterung der Entwicklungsordner ist, den der Nutzer wählte (Q36, erweiterungen/13); `reload` liest die Liste
 *   neu, gleicht den Erweiterungs-Host ab (`refresh`) und sagt es den Fenstern (`reloaded`, erweiterungen/13). `events` liefert die eigenen Ereignisse der laufenden
 *   Erweiterungen (`readyManifests`, erweiterungen/16).
 *
 * - **Am MCP-Endpunkt** (mcp-server/04, Q18): Über HTTP gibt es keinen Grant. Die eine Erweiterung ist die, deren
 *   Ordner der Nutzer als Entwicklungsordner gewählt hat, und nur, wenn er zur Umgebung aus `X-Minimap-Folder`
 *   gehört (`<umgebung>/.minimap/extensions/<id>/`) oder in den Nutzerdaten liegt (`atEndpoint`). Gefragt wird dann
 *   ohne Pipe, mit denselben Regeln wie über das Gateway.
 *
 * Vertrauen setzt das Gateway nie: Nach einem Bau ändert sich der Hash, und das Fenster fragt neu (Q7, Q36). Es
 * startet keine Session und schreibt in kein Terminal.
 */
import { createHash, randomBytes } from 'node:crypto'
import * as v from 'valibot'
import type { AbsolutePath } from '../../../shared/brands'
import { environment } from '../../../shared/contract/events/define'
import { instanceKeyOf, type UserExtension } from '../../../shared/extension-api/discover'
import type { ExtensionManifest } from '../../../shared/extension-api/manifest'
import { ownEventCatalog } from '../../../shared/extension-tools/catalog'
import {
  extensionTarget,
  extensionToolsMcpConfig,
  gatewayRequestSchema,
  type ExtensionToolAnswer,
  type ExtensionToolsStart,
  type GatewayRequest
} from '../../../shared/extension-tools/tools'
import { samePath, type PathPlatform } from '../../../shared/path-containment'
import type { FailureReason } from '../../../shared/plugins/failure'
import { APP_FILES, type AppData } from '../../ports/app-data'
import { pathRulesFor } from '../../git'
import type { Disposable } from '../../ports/disposable'
import type { StudioPipeListener, LocalToolHost } from '../../ports/studio-tool'

interface Options {
  /** Pipe und Dateien (`extensionToolsHost`); ohne bekommt keine Session den Server. */
  host: LocalToolHost | undefined
  appData: Pick<AppData, 'read' | 'setKey'>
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
  /** Nach `reload`: Die Fenster lesen die Liste neu und laden das Renderer-Bündel frisch (erweiterungen/13). */
  reloaded?(id: string): void
  platform: PathPlatform
  /** Nur im Test ersetzt: 32 Zufallsbytes. */
  token?: () => string
}

/** Die eine Erweiterung am MCP-Endpunkt: ihr Ordner und wie die Werkzeuge den Kern fragen. */
interface EndpointTarget {
  readonly folder: string
  ask(op: GatewayRequest['op']): Promise<ExtensionToolAnswer>
}

export interface ExtensionTools extends Disposable, ExtensionToolsStart {
  /** Nach dem Start der App: jeder gespeicherte Grant bekommt die Pipe und ein Token dieses Laufs. */
  resume(): Promise<void>
  /** Die eine Erweiterung für einen Client am MCP-Endpunkt in `environment` (einer offenen Umgebung). */
  atEndpoint(environment: AbsolutePath): EndpointTarget | { reason: 'not-development-folder' }
}

const storedGrant = v.object({ environment, target: extensionTarget })
type StoredGrant = v.InferOutput<typeof storedGrant>

const GRANTS = 'grants'

export function createExtensionTools(options: Options): ExtensionTools {
  const { host, appData, platform } = options
  /** Ordner nach den Regeln von `platform`, wie `containsPath` sie vergleicht, nicht nach denen des Rechners. */
  const { join, basename } = pathRulesFor(platform)
  const token = options.token ?? (() => randomBytes(32).toString('hex'))
  /** Token dieses Laufs → Grant. */
  const byToken = new Map<string, StoredGrant>()
  let listening: Promise<StudioPipeListener | undefined> | undefined

  function stored(): Record<string, StoredGrant> {
    const read = v.safeParse(
      v.object({ [GRANTS]: v.record(v.string(), v.unknown()) }),
      appData.read(APP_FILES.extensionTools)
    )
    if (!read.success) return {}
    const grants: Record<string, StoredGrant> = {}
    for (const [key, value] of Object.entries(read.output[GRANTS])) {
      const grant = v.safeParse(storedGrant, value)
      if (grant.success) grants[key] = grant.output
    }
    return grants
  }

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

  async function answer(message: unknown): Promise<ExtensionToolAnswer> {
    const read = v.safeParse(gatewayRequestSchema, message)
    if (!read.success) return { reason: 'invalid-input' }
    const grant = byToken.get(read.output.token)
    if (!grant) return { reason: 'not-granted' }
    return answerFor(grant, read.output.op)
  }

  async function answerFor(grant: StoredGrant, op: GatewayRequest['op']): Promise<ExtensionToolAnswer> {
    if (op === 'events') return { ok: true, result: ownEventCatalog(options.extensions.readyManifests()) }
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

  function listen(): Promise<StudioPipeListener | undefined> {
    listening ??= (async () => {
      const listener = await host?.listen(() => ({ receive: answer, closed: () => {} }))
      return listener && 'address' in listener ? listener : undefined
    })()
    return listening
  }

  /** Schreibt beide Dateien eines Grants mit neuem Token; `undefined`, wenn es nicht geht. */
  async function issue(key: string, grant: StoredGrant): Promise<string | undefined> {
    const server = host?.server
    const listener = await listen()
    if (!host || !server || !listener) return undefined
    const fresh = token()
    const grantFile = await host.writeConfig(
      `${key}-grant`,
      `${JSON.stringify({ address: listener.address, token: fresh })}\n`
    )
    if (typeof grantFile !== 'string') return undefined
    const config = await host.writeConfig(key, extensionToolsMcpConfig(server, folderOf(grant), grantFile))
    if (typeof config !== 'string') return undefined
    for (const [old, known] of byToken) if (keyOf(known) === key) byToken.delete(old)
    byToken.set(fresh, grant)
    return config
  }

  return {
    async start(environment, target) {
      if (!host?.server) return undefined
      const grant = { environment, target }
      const key = keyOf(grant)
      const config = await issue(key, grant)
      if (!config) return undefined
      appData.setKey(APP_FILES.extensionTools, GRANTS, { ...stored(), [key]: grant })
      return { config }
    },
    atEndpoint(environment) {
      const grant = developmentGrant(environment)
      if (!grant) return { reason: 'not-development-folder' }
      return { folder: folderOf(grant), ask: (op) => answerFor(grant, op) }
    },
    async resume() {
      if (!host?.server) return
      for (const [key, grant] of Object.entries(stored())) await issue(key, grant)
    },
    dispose() {
      void listening?.then((listener) => listener?.dispose())
    }
  }
}
