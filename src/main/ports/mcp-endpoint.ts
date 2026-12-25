/**
 * Port „MCP-Endpunkt“ (mcp-server/03, Spec Q1, Q3, Q9, Q10, Q16): der lokale HTTP-Zugang zu Minimaps eigenen
 * MCP-Servern für Clients von außen, und die Datei mit dem Token des Rechners.
 *
 * Der Adapter kennt Node und das MCP-SDK (Streamable HTTP); was eine Anfrage darf, entscheidet der Kern über
 * `admit` (Host, Origin, Token, Pfad), bevor der Adapter sie einem Server gibt. So bleiben die Regeln an einer
 * Stelle, und der Adapter setzt nie selbst einen CORS-Header.
 *
 * Die Naht für die Server (Tickets 04 und 05): Ein Server hinter einem Pfad ist ein `McpToolServer`, nur Daten und
 * ein Aufruf. Die Naht für die Überwachung (Ticket 06): `sessionOpened`/`sessionClosed` melden jeden Client, und
 * jeder Werkzeugaufruf geht durch `McpToolServer.call`, das der Kern umhüllen kann.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { Disposable } from './disposable'
import type { ExtensionToolAnswer, GatewayRequest } from '../../shared/extension-tools/tools'
import type { EventsSinceQuery } from '../../shared/extension-tools/events-since'
import type { McpRequestReason, McpServerName } from '../../shared/mcp/endpoint'
import type { McpImage, McpToolAnnotations } from '../../shared/mcp/tool-content'
import type { PathPlatform } from '../../shared/path-containment'

/** Was die Prüfung einer Anfrage braucht, roh aus den Kopfzeilen. */
export interface McpHttpRequest {
  readonly method: string
  /** Pfad mit Abfrage, wie in der Anfragezeile. */
  readonly path: string
  readonly host: string | undefined
  readonly origin: string | undefined
  readonly authorization: string | undefined
}

/**
 * Die Beschreibung eines Werkzeugs, wie `tools/list` sie liefert. `annotations` und `outputSchema` sind wahlweise
 * (agenten-zugriff/06); die Server „extensions“ und „inbox“ bleiben ohne.
 */
interface McpToolDescriptor {
  readonly name: string
  readonly description: string
  readonly inputSchema: Readonly<Record<string, unknown>>
  readonly outputSchema?: Readonly<Record<string, unknown>>
  readonly annotations?: McpToolAnnotations
}

/** Ein verbundener Client: seine MCP-Sitzung, Name und Version aus `clientInfo`, sobald er sich vorgestellt hat. */
export interface McpClient {
  readonly session: string
  readonly server: McpServerName
  readonly name: string | undefined
  readonly version: string | undefined
}

/** Wer fragt, für `tools/list` und einen Aufruf; `folder` aus der Kopfzeile `X-Minimap-Folder` (Q18), roh. */
export interface McpToolAsker {
  readonly client: McpClient
  readonly folder: string | undefined
  /**
   * Das Token je Session aus `X-Minimap-Agent` und das Client-Token aus `X-Minimap-Client` (agenten-zugriff/15), roh;
   * nur der Resolver der Agenten-API liest sie, nie Protokoll oder Überwachung.
   */
  readonly agentToken?: string | undefined
  readonly clientToken?: string | undefined
}

/** Ein Werkzeugaufruf über den Endpunkt. */
export interface McpToolCall extends McpToolAsker {
  readonly tool: string
  readonly arguments: Readonly<Record<string, unknown>>
  /** Bricht ab, wenn der Client den Aufruf abbricht oder seine Sitzung endet (agenten-zugriff/30). */
  readonly signal?: AbortSignal | undefined
}

/**
 * Die Antwort auf einen Aufruf in der Form von MCP (`isError`): strukturiert und als kurzer Text für den Agenten,
 * wahlweise mit Bildern (agenten-zugriff/06), die der Host nach dem Text schickt. Ohne `images` keine Bilder.
 */
interface McpToolReply {
  readonly isError: boolean
  readonly structured: Readonly<Record<string, unknown>>
  readonly text: string
  readonly images?: readonly McpImage[]
}

/** Ein Server hinter einem Pfad (Tickets 04, 05): Name, Werkzeuge und ihr Aufruf. Wirft nie. */
export interface McpToolServer {
  readonly name: string
  readonly version: string
  /** Die Werkzeuge, wie `asker` sie sieht (agenten-zugriff/24); ohne ihn die für die Überwachung. */
  tools(asker?: McpToolAsker): readonly McpToolDescriptor[]
  /** Meldet, dass `tools` jetzt anders antworten kann; ein Server mit fester Liste hat es nicht. */
  onToolsChanged?(listener: () => void): Disposable
  call(call: McpToolCall): Promise<McpToolReply>
  /** Eine MCP-Sitzung dieses Servers endete (der Client ging, getrennt, Stopp); für Zustand je Sitzung (Ticket 05). */
  closed?(client: McpClient): void
}

/**
 * Was der Server „extensions“ am Endpunkt braucht (mcp-server/04): die Vorlage aus dem Paket der App, die offenen
 * Umgebungen (für `X-Minimap-Folder`, Q18) und je Umgebung die eine Erweiterung (`ExtensionToolAnswers.atEndpoint`). Der
 * Adapter dazu kommt aus den Teilen der App (`ExtensionHostAppParts.httpServer`), wie bei der Inbox.
 */
export interface ExtensionToolsHttpParts {
  /** `packages/extension-api/template` aus dem Paket der App. */
  readonly template: string
  environments(): readonly AbsolutePath[]
  readonly platform: PathPlatform
  target(
    environment: AbsolutePath
  ):
    | { readonly folder: string; ask(op: GatewayRequest['op'], since?: EventsSinceQuery): Promise<ExtensionToolAnswer> }
    | { reason: 'not-development-folder' }
}

/** Zugelassen mit dem Server dahinter, oder abgewiesen mit Grund. */
export type McpAdmission = { server: McpServerName; handler: McpToolServer } | { reason: McpRequestReason }

/** Was der Kern dem Adapter beim Binden gibt. */
export interface McpHttpHandlers {
  /** Für jede Anfrage, bevor irgendetwas anderes geschieht. */
  admit(request: McpHttpRequest): McpAdmission
  sessionOpened?(client: McpClient): void
  sessionClosed?(client: McpClient): void
  /** Eine Anfrage scheiterte unerwartet (Antwort 500); der Kern schreibt es ins Protokoll. */
  failed?(error: unknown): void
}

/** Ein gebundener Endpunkt. */
export interface McpListening {
  /** Die Adresse, unter der Clients den Endpunkt erreichen: immer `127.0.0.1`, auch wenn er `::1` dazu hält. */
  readonly host: string
  readonly port: number
  /** Trennt alle offenen MCP-Sitzungen, oder nur die eines Servers; der Endpunkt bleibt gebunden. */
  disconnect(server?: McpServerName): Promise<void>
  /** Trennt alles und gibt den Port auf beiden Adressen frei. */
  close(): Promise<void>
}

/** Warum das Binden scheiterte: Der Port ist auf einer der zwei Adressen belegt (Q10), oder ein anderer Fehler. */
export type McpBindReason = 'port-in-use' | 'bind-failed'

export interface McpHttpHost {
  /**
   * Bindet je genau einmal an `127.0.0.1:<port>` und `[::1]:<port>` (E196); kein zweiter Versuch, kein anderer Port.
   * Scheitert eine Adresse, bleibt keine gebunden. Kennt der Rechner `::1` nicht, genügt `127.0.0.1`.
   */
  listen(port: number, handlers: McpHttpHandlers): Promise<McpListening | { reason: McpBindReason }>
}

/** Die Datei mit dem Token in den Nutzerdaten, Rechte 0600 (Q9); nie unter dem Ordner einer Umgebung. */
export interface McpTokenFile {
  /** Der gespeicherte Text, oder `undefined`, wenn es keine Datei gibt oder sie sich nicht lesen lässt. */
  read(): Promise<string | undefined>
  write(token: string): Promise<{ ok: true } | { reason: 'write-failed' }>
}
