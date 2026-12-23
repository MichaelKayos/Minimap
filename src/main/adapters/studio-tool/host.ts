/**
 * Adapter „Studio-Werkzeug“ (design-studio/24): die Pipe des Gateways mit
 * `node:net`, die Dateien für `--mcp-config` mit `node:fs` und der Befehl, mit
 * dem `claude` den MCP-Prozess startet.
 *
 * Unter Windows lauscht eine benannte Pipe `\\.\pipe\minimap-studio-<uuid>`.
 * Node setzt dort keine eigene Zugriffsliste und kann sie nur erweitern
 * (`readableAll`, `writableAll`), nicht einschränken: Es gilt die Vorgabe von
 * Windows (voller Zugriff für den eigenen Nutzer, System und Administratoren,
 * für alle anderen nur Lesen). Die Pipe allein schützt dort also nicht; Ausweis
 * ist das einmalige Token mit 32 Zufallsbytes. libuv legt die erste Instanz mit
 * `FILE_FLAG_FIRST_PIPE_INSTANCE` an, und der Name ist zufällig: Ein anderer
 * Prozess kann die Pipe nicht vorher belegen. Unter macOS und Linux ein Socket
 * 0600 in einem Ordner 0700 unter dem Temp-Ordner, nur für den eigenen Nutzer
 * (kurzer Pfad, Grenze etwa 104 Zeichen).
 *
 * Der MCP-Prozess ist das Programm der App selbst mit dem Startschalter
 * `--minimap-mcp-server=<art>` (`src/shared/mcp/server-switch.ts`, Spec-Review
 * P1-9), ohne `ELECTRON_RUN_AS_NODE`: So läuft er auch im ausgelieferten Paket,
 * dessen Fuse `runAsNode` aus ist (security/03). Beim Entwickeln steht das
 * Hauptbündel vorne, das Electron laden soll.
 */
import { chmod, mkdir, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { absolutePath, type AbsolutePath } from '../../../shared/brands'
import { mcpServerArguments, type McpServerKind } from '../../../shared/mcp/server-switch'
import type { StudioServerCommand } from '../../../shared/studio/studio-tool'
import type { StudioPipeListener, StudioPipePeer, LocalToolHost } from '../../ports/studio-tool'
import { listenForLines } from '../pipe-lines'

/** Länger darf eine Zeile an der Pipe nicht werden; sonst endet die Verbindung. */
const MAX_LINE = 1024 * 1024
const KEY = /^[a-z0-9-]{1,64}$/
/** Eine Datei dieses Ordners, auch eine halb geschriebene. */
const CONFIG_FILE = /^[a-z0-9-]{1,64}\.json(\.part)?$/

export interface HostOptions {
  /** Der Ordner der Konfigurationsdateien in den App-Daten. */
  folder: AbsolutePath
  /** Im ausgelieferten Paket lädt das Programm seine App selbst; beim Entwickeln braucht es `entry`. */
  packaged: boolean
  /** Das System (`HostPlatform.id`): benannte Pipe oder Socket. */
  system: string
  /** Das Programm der App (`process.execPath`). */
  execPath: string
  /** Das Hauptbündel der App (`out/main/index.js`), nur beim Entwickeln vorne in den Argumenten. */
  entry: string
}

/** Was ein MCP-Prozess dieser Art anders hat: seine Art im Startschalter, der Name der Pipe und Variablen für ihn. */
interface ServerOptions {
  kind: McpServerKind
  /** Anfang des Namens der Pipe bzw. des Temp-Ordners, etwa `minimap-studio`. */
  prefix: string
  env?: Readonly<Record<string, string>>
  /**
   * Antworten in der Reihenfolge der Anfragen (Vorgabe: „studio“, „extensions“) oder nebeneinander
   * (`false`: „interactions“ mit langen Warteaufrufen, agent-driven-interactions/02).
   */
  ordered?: boolean
}

/**
 * Wie `claude` den MCP-Prozess startet: das Programm der App mit dem Startschalter, ein eigenes Profil im Ordner.
 * Auch für den Server `minimap` der eigenen Sessions (agenten-zugriff/11), der keine Pipe braucht.
 */
export function serverCommand(
  { folder, packaged, system, execPath, entry }: HostOptions,
  { kind, env }: Pick<ServerOptions, 'kind' | 'env'>
): StudioServerCommand {
  const args = mcpServerArguments({
    kind,
    ...(packaged ? {} : { entry }),
    profile: join(folder, 'server'),
    system
  })
  return { command: execPath, args, env: { ...env } }
}

export function studioToolHost(options: HostOptions): LocalToolHost {
  return pipeToolHost(options, { kind: 'studio', prefix: 'minimap-studio' })
}

/**
 * Pipe, Dateien und Befehl für einen MCP-Prozess der App: auch für den Werkzeugsatz „extensions“
 * (erweiterungen/17, `../extension-tools/host.ts`) und `minimap-interactions`
 * (agent-driven-interactions/02, `../interactions-mcp/host.ts`), mit eigener Art im Startschalter und eigener Pipe.
 */
export function pipeToolHost(options: HostOptions, spec: ServerOptions): LocalToolHost {
  const { folder, system } = options
  const ordered = spec.ordered ?? true
  const configPath = (key: string): string => join(folder, `${key}.json`)

  async function listen(accept: () => StudioPipePeer): Promise<StudioPipeListener | { reason: 'failed' }> {
    const listening = await listenForLines({
      system,
      pipeName: spec.prefix,
      folderPrefix: spec.prefix,
      socketName: 'gateway.sock',
      maxLine: MAX_LINE,
      ordered,
      accept
    })
    return listening ? { address: listening.address, dispose: listening.close } : { reason: 'failed' }
  }

  return {
    server: serverCommand(options, spec),
    listen,
    async writeConfig(key, text) {
      if (!KEY.test(key)) return { reason: 'failed' }
      const path = configPath(key)
      try {
        await mkdir(folder, { recursive: true, mode: 0o700 })
        const partial = `${path}.part`
        await writeFile(partial, text, { mode: 0o600 })
        await chmod(partial, 0o600)
        await rename(partial, path)
        return absolutePath(path)
      } catch {
        return { reason: 'failed' }
      }
    },
    async removeConfig(key) {
      if (KEY.test(key)) await rm(configPath(key), { force: true }).catch(() => undefined)
    },
    async clearConfigs(prefix = '') {
      const names = await readdir(folder).catch(() => [])
      const stale = names.filter((name) => CONFIG_FILE.test(name) && name.startsWith(prefix))
      await Promise.all(stale.map((name) => rm(join(folder, name), { force: true }).catch(() => undefined)))
    }
  }
}
