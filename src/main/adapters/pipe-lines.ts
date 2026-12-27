/**
 * Zeilen über eine lokale Pipe mit `node:net`, gemeinsam für die Pipe des Studios (`studio-tool/host.ts`) und die
 * lokale Tür der Agenten-API (`agent-api-door/host.ts`). Je Zeile eine JSON-Nachricht, je Antwort eine Zeile zurück,
 * in der Reihenfolge der Anfragen oder, mit `ordered: false`, sobald sie da ist.
 *
 * - **Windows:** eine benannte Pipe `\\.\pipe\<name>-<uuid>`, je Öffnen ein neuer zufälliger Name. Es gilt die
 *   Zugriffsliste, die Windows vorgibt (Lesen für Everyone), außer `secure` setzt eine eigene (die lokale Tür,
 *   `agent-api-door/pipe-access.ts`); libuv legt die erste Instanz mit `FILE_FLAG_FIRST_PIPE_INSTANCE` an.
 * - **macOS, Linux:** ein Socket 0600 in einem neuen Ordner 0700 unter dem Temp-Ordner (kurzer Pfad, Grenze etwa
 *   104 Zeichen).
 *
 * Wer was darf, sagt der Aufrufer, nicht die Pipe.
 */
import { randomBytes, randomUUID } from 'node:crypto'
import { chmod, mkdir, rm } from 'node:fs/promises'
import { createServer, type Server, type Socket } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/**
 * Die Gegenseite einer Verbindung: beantwortet jede Nachricht (`undefined`, wenn die Zeile kein JSON war); ergibt sie
 * `undefined`, geht keine Zeile zurück.
 */
interface PipeLinePeer {
  receive(message: unknown): unknown
  closed?(): void
}

interface PipeLineOptions {
  /** Das System (`HostPlatform.id`): benannte Pipe oder Socket. */
  system: string
  /** Anfang des Namens der Pipe unter Windows, etwa `minimap-studio`. */
  pipeName: string
  /** Anfang des Temp-Ordners unter macOS und Linux. */
  folderPrefix: string
  /** Der Name des Sockets in diesem Ordner. */
  socketName: string
  /** Länger darf eine Zeile nicht werden; sonst endet die Verbindung. */
  maxLine: number
  /**
   * Antworten in der Reihenfolge der Anfragen (Vorgabe) oder nebeneinander (`false`: „interactions“ mit langen
   * Warteaufrufen, agent-driven-interactions/02).
   */
  ordered?: boolean
  /** Je neue Verbindung eine Gegenseite. */
  accept(): PipeLinePeer
}

interface PipeLineListening {
  address: string
  /** Trennt jede Verbindung, schließt die Pipe und löscht den eigenen Ordner. */
  close(): void
}

function parsed(line: string): unknown {
  try {
    return JSON.parse(line) as unknown
  } catch {
    return undefined
  }
}

interface ServeOptions {
  maxLine: number
  ordered: boolean
  ready: Promise<boolean>
}

/**
 * Liest Zeilen einer Verbindung, gibt sie an `peer` und schreibt jede Antwort als Zeile zurück: `ordered`
 * nacheinander in der Reihenfolge der Anfragen, sonst nebeneinander, sobald sie da ist.
 */
function serve(socket: Socket, peer: PipeLinePeer, { maxLine, ordered, ready }: ServeOptions): void {
  let buffer = ''
  // Erst wenn die Pipe geschützt ist (`secure`), geht eine Zeile an `peer`; sonst endet die Verbindung ungelesen.
  const gate = ready.then((secured) => {
    if (!secured) socket.destroy()
  })
  let queue = gate
  socket.setEncoding('utf8')
  socket.on('error', () => {})
  socket.on('close', () => peer.closed?.())
  socket.on('data', (chunk: string) => {
    buffer += chunk
    if (buffer.length > maxLine) {
      socket.destroy()
      return
    }
    for (let at = buffer.indexOf('\n'); at >= 0; at = buffer.indexOf('\n')) {
      const message = parsed(buffer.slice(0, at))
      buffer = buffer.slice(at + 1)
      const answered = (ordered ? queue : gate)
        .then(() => (socket.destroyed ? undefined : peer.receive(message)))
        .then((reply) => {
          if (!socket.destroyed && reply !== undefined) socket.write(`${JSON.stringify(reply)}\n`)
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

/** Eine Adresse, bevor jemand dort lauscht: Name der Pipe, oder Socket in einem Ordner, den es noch nicht gibt. */
interface LineAddress {
  readonly address: string
  /** Unter macOS und Linux der eigene Ordner des Sockets; `listenForLines` legt ihn an (0700). */
  readonly folder?: string
}

/**
 * Wählt eine neue, zufällige Adresse, ohne schon zu lauschen (agenten-zugriff/16, P2-8): So kennt der Zusammenbau
 * sie, bevor die Pipe offen ist. Den Ordner legt erst `listenForLines` an, und nur, wenn es ihn noch nicht gibt.
 */
export function reserveLineAddress(
  options: Pick<PipeLineOptions, 'system' | 'pipeName' | 'folderPrefix' | 'socketName'>
): LineAddress {
  if (options.system === 'win32') return { address: `\\\\.\\pipe\\${options.pipeName}-${randomUUID()}` }
  const folder = join(tmpdir(), `${options.folderPrefix}-${randomBytes(6).toString('hex')}`)
  return { address: join(folder, options.socketName), folder }
}

/** Legt den eigenen Ordner neu an (0700); gibt es ihn schon, gilt er nicht als eigener. */
async function ownFolder(folder: string): Promise<boolean> {
  try {
    await mkdir(folder, { mode: 0o700 })
    await chmod(folder, 0o700)
    return true
  } catch {
    return false
  }
}

interface ListenAt {
  /** Die vorher gewählte Adresse (`reserveLineAddress`); ohne: eine neue. */
  at?: LineAddress
  /**
   * Schützt die Pipe gleich nach dem Lauschen (unter Windows die Zugriffsliste, agenten-zugriff/16.4). Bis dahin geht
   * keine Zeile an eine Gegenseite; ergibt es `false`, schließt die Pipe, und keine Zeile kam an.
   */
  secure?: (address: string) => Promise<boolean>
}

/**
 * Öffnet die Pipe unter `at`; `undefined`, wenn weder Ordner noch Pipe entstehen oder `secure` scheitert.
 */
export async function listenForLines(options: PipeLineOptions & ListenAt): Promise<PipeLineListening | undefined> {
  let secured: (ok: boolean) => void = () => {}
  const ready = options.secure ? new Promise<boolean>((done) => (secured = done)) : Promise.resolve(true)
  const sockets = new Set<Socket>()
  const server = createServer((socket) => {
    sockets.add(socket)
    socket.on('close', () => sockets.delete(socket))
    serve(socket, options.accept(), { maxLine: options.maxLine, ordered: options.ordered ?? true, ready })
  })
  const { address, folder } = options.at ?? reserveLineAddress(options)
  if (folder !== undefined && !(await ownFolder(folder))) return undefined
  const own = folder
  const close = () => {
    for (const socket of sockets) socket.destroy()
    server.close()
    if (own) void rm(own, { recursive: true, force: true }).catch(() => undefined)
  }
  if (!(await listenOn(server, address))) {
    secured(false)
    close()
    return undefined
  }
  if (own) await chmod(address, 0o600).catch(() => undefined)
  const safe = options.secure ? await options.secure(address).catch(() => false) : true
  secured(safe)
  if (!safe) {
    close()
    return undefined
  }
  return { address, close }
}
