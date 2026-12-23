/**
 * Port „Interaktionen beim Start“ (agent-driven-interactions/02, Q75): Der
 * native Claude-Adapter fragt vor jedem Lauf, ob die Umgebung den MCP-Server
 * `minimap-interactions` bekommt. Ohne Antwort (aus, nicht aktiviert, Build
 * ohne Server) startet der Lauf genau wie bisher. Mit Antwort bekommt er den
 * Eintrag des Servers mit einem Token nur für diesen Lauf (`servers`, für
 * `mcp_set_servers` über stdin) und dieselbe Angabe als Datei für
 * `--mcp-config`; `release` entzieht das Token und löscht die Datei, sobald
 * der Lauf endet.
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { InteractionsMcpServers } from '../../shared/interactions/mcp'

export interface InteractionRun {
  /** Der Arbeitsordner des Laufs; er bestimmt die Umgebung. */
  cwd: AbsolutePath
  sessionId: SessionId
  runId: string
  /**
   * Wer aufruft (agent-driven-interactions/41): `codex` für den Codex-Adapter, damit Empfänger und Besitz
   * `codex:<Session>` heißen. Ohne Angabe der Aufrufer der Vorbereitung (native Claude-Läufe: `claude`).
   */
  principal?: string
}

/**
 * Was der Lauf über den Server erfuhr (Ticket 10): `connected` (das init nennt ihn), `missing` (das init nennt
 * keinen Server) oder `refused` (die CLI beantwortete `mcp_set_servers` mit einem Fehler).
 */
export type InteractionServerOutcome = 'connected' | 'missing' | 'refused'

export interface PreparedInteractions {
  servers: InteractionsMcpServers
  release(): Promise<void>
  /** Meldet, ob der Lauf den Server bekam; ohne ihn steht es im Protokoll, und das Token endet sofort. */
  report?(outcome: InteractionServerOutcome): void
}

export interface InteractionLaunch {
  /** Wirft nie: Ein Fehler steht im Protokoll der App, der Lauf startet dann ohne den Server. */
  prepare(run: InteractionRun): Promise<PreparedInteractions | undefined>
}

/** Ein erster Start aus `claude --bg` mit dem Server (Q96): die Datei für `--mcp-config`, danach `bind` oder `cancel`. */
export interface InteractionSessionStart {
  config: AbsolutePath
  bind(session: SessionId): void
  cancel(): void
}

/**
 * Der Server für Sessions aus `claude --bg` (Q96): beim ersten Start eine eigene Datei je Session mit eigenem Token,
 * vor jedem Wecken derselbe Pfad mit neuem Token. Beide werfen nie; ohne Freigabe der Umgebung kein Server.
 */
export interface InteractionSessions {
  start(cwd: AbsolutePath): Promise<InteractionSessionStart | undefined>
  wake(session: SessionId): Promise<void>
}
