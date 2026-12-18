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
import { randomUUID } from 'node:crypto'
import { chmod, mkdir, mkdtemp, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { createServer, type Server, type Socket } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { absolutePath, type AbsolutePath } from '../../../shared/brands'
import { mcpServerArguments, type McpServerKind } from '../../../shared/mcp/server-switch'
import type { StudioServerCommand } from '../../../shared/studio/studio-tool'
import type { StudioPipeListener, StudioPipePeer, LocalToolHost } from '../../ports/studio-tool'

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

/** Wie `claude` den MCP-Prozess startet: das Programm der App mit dem Startschalter, ein eigenes Profil im Ordner. */
function serverCommand(
  { folder, packaged, system, execPath, entry }: HostOptions,
  { kind, env }: ServerOptions
): StudioServerCommand {
  const args = mcpServerArguments({
    kind,
    ...(packaged ? {} : { entry }),
    profile: join(folder, 'server'),
    system
  })
  return { command: execPath, args, env: { ...env } }
}

/**
 * Liest Zeilen einer Verbindung, gibt sie an `peer` und schreibt jede Antwort als Zeile zurück:
 * `ordered` nacheinander in der Reihenfolge der Anfragen, sonst nebeneinander, sobald sie da ist.
 */
function serve(socket: Socket, peer: StudioPipePeer, ordered: boolean): void {
  let buffer = ''
  let queue = Promise.resolve()
  socket.setEncoding('utf8')
  socket.on('error', () => {})
  socket.on('close', () => peer.closed())
  socket.on('data', (chunk: string) => {
    buffer += chunk
    if (buffer.length > MAX_LINE) {
      socket.destroy()
      return
    }
    for (let at = buffer.indexOf('\n'); at >= 0; at = buffer.indexOf('\n')) {
      const line = buffer.slice(0, at)
      buffer = buffer.slice(at + 1)
      let message: unknown
      try {
        message = JSON.parse(line)
      } catch {
        message = undefined
      }
      const turn = ordered ? queue : Promise.resolve()
      const answered = turn
        .then(() => peer.receive(message))
        .then((reply) => {
          if (!socket.destroyed) socket.write(`${JSON.stringify(reply)}\n`)
        })
        .catch(() => {
          socket.destroy()
        })
      if (ordered) queue = answered
    }
  })
}

async function listenOn(server: Server, address: string): Promise<boolean> {
  return new Promise((done) => {
    server.once('error', () => done(false))
    server.listen(address, () => done(true))
  })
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
    const sockets = new Set<Socket>()
    const server = createServer((socket) => {
      sockets.add(socket)
      socket.on('close', () => sockets.delete(socket))
      serve(socket, accept(), ordered)
    })
    const own = system === 'win32' ? undefined : await mkdtemp(join(tmpdir(), `${spec.prefix}-`)).catch(() => undefined)
    if (system !== 'win32' && !own) return { reason: 'failed' }
    const address = own ? join(own, 'gateway.sock') : `\\\\.\\pipe\\${spec.prefix}-${randomUUID()}`
    if (!(await listenOn(server, address))) return { reason: 'failed' }
    if (own) await chmod(address, 0o600).catch(() => undefined)
    return {
      address,
      dispose() {
        for (const socket of sockets) socket.destroy()
        server.close()
        if (own) void rm(own, { recursive: true, force: true }).catch(() => undefined)
      }
    }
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
    async clearConfigs() {
      const names = await readdir(folder).catch(() => [])
      const stale = names.filter((name) => CONFIG_FILE.test(name))
      await Promise.all(stale.map((name) => rm(join(folder, name), { force: true }).catch(() => undefined)))
    }
  }
}
