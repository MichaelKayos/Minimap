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
 * Der MCP-Prozess läuft mit dem Programm der App als Node
 * (`ELECTRON_RUN_AS_NODE`). Das ausgelieferte Paket schaltet das ab (Fuse
 * `runAsNode`, security/03); dort gibt es darum keinen Befehl, und das Studio
 * bleibt auf dem Dateiweg.
 */
import { randomUUID } from 'node:crypto'
import { chmod, mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises'
import { createServer, type Server, type Socket } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { absolutePath, type AbsolutePath } from '../../../shared/brands'
import type { StudioServerCommand } from '../../../shared/studio/studio-tool'
import type { StudioPipeListener, StudioPipePeer, StudioToolHost } from '../../ports/studio-tool'
import serverPath from './server?modulePath'

/** Länger darf eine Zeile an der Pipe nicht werden; sonst endet die Verbindung. */
const MAX_LINE = 1024 * 1024
const KEY = /^[a-z0-9-]{1,64}$/

interface HostOptions {
  /** Der Ordner der Konfigurationsdateien in den App-Daten. */
  folder: AbsolutePath
  /** Ein ausgeliefertes Paket startet keinen MCP-Prozess (siehe oben). */
  packaged: boolean
  /** Das System (`HostPlatform.id`): benannte Pipe oder Socket. */
  system: string
  /** Das Programm der App (`process.execPath`). */
  execPath: string
}

/** Wie `claude` den MCP-Prozess startet: das Programm der App als Node mit dem gebündelten Skript. */
function studioServerCommand(execPath: string, script: string): StudioServerCommand {
  return { command: execPath, args: [script], env: { ELECTRON_RUN_AS_NODE: '1' } }
}

/** Liest Zeilen einer Verbindung, gibt sie nacheinander an `peer` und schreibt jede Antwort als Zeile zurück. */
function serve(socket: Socket, peer: StudioPipePeer): void {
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
      queue = queue
        .then(() => peer.receive(message))
        .then((reply) => {
          if (!socket.destroyed) socket.write(`${JSON.stringify(reply)}\n`)
        })
        .catch(() => {
          socket.destroy()
        })
    }
  })
}

async function listenOn(server: Server, address: string): Promise<boolean> {
  return new Promise((done) => {
    server.once('error', () => done(false))
    server.listen(address, () => done(true))
  })
}

export function studioToolHost({ folder, packaged, system, execPath }: HostOptions): StudioToolHost {
  const configPath = (key: string): string => join(folder, `${key}.json`)

  async function listen(accept: () => StudioPipePeer): Promise<StudioPipeListener | { reason: 'failed' }> {
    const sockets = new Set<Socket>()
    const server = createServer((socket) => {
      sockets.add(socket)
      socket.on('close', () => sockets.delete(socket))
      serve(socket, accept())
    })
    const own = system === 'win32' ? undefined : await mkdtemp(join(tmpdir(), 'minimap-studio-')).catch(() => undefined)
    if (system !== 'win32' && !own) return { reason: 'failed' }
    const address = own ? join(own, 'gateway.sock') : `\\\\.\\pipe\\minimap-studio-${randomUUID()}`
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
    server: packaged ? undefined : studioServerCommand(execPath, serverPath),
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
    }
  }
}
