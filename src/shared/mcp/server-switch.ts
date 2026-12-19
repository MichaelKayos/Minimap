/**
 * Der Startschalter der MCP-Prozesse „studio“ (design-studio/24), „extensions“ (erweiterungen/17) und
 * „work-contexts“ (Arbeitsstände, M15 Ticket 69): `claude` startet
 * den Server über `--mcp-config` als stdio-Kommando, und das Kommando ist das Programm der App selbst mit diesem
 * Schalter (Spec-Review P1-9). Der Einstieg `src/main/index.ts` erkennt ihn vor allem anderen und betreibt dann nur
 * den Server, ohne Fenster, Tray und Sperre der einzigen Instanz.
 *
 * Kein `ELECTRON_RUN_AS_NODE`: Das ausgelieferte Paket schaltet die Fuse `runAsNode` ab (security/03), und der
 * Schalter startet nur den festen Code der App, kein beliebiges Skript. Das eigene Profil (`--user-data-dir`) hält
 * Chromium aus den Nutzerdaten der laufenden App (`Local State`, Caches).
 */

export const MCP_SERVER_SWITCH = '--minimap-mcp-server'

const MCP_SERVER_KINDS = ['studio', 'extensions', 'work-contexts'] as const
export type McpServerKind = (typeof MCP_SERVER_KINDS)[number]

/** Die Art aus der Kommandozeile (`--minimap-mcp-server=<art>`); ohne Schalter oder mit fremder Art `undefined`. */
export function mcpServerKind(argv: readonly string[]): McpServerKind | undefined {
  const prefix = `${MCP_SERVER_SWITCH}=`
  const value = argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length)
  return MCP_SERVER_KINDS.find((kind) => kind === value)
}

interface ServerArguments {
  kind: McpServerKind
  /** Beim Entwickeln das Hauptbündel (`out/main/index.js`), das Electron laden soll; im Paket fehlt es. */
  entry?: string
  /** Der Ordner für das Profil von Chromium in diesem Prozess. */
  profile: string
  /** Das System (`HostPlatform.id`). */
  system: string
}

/**
 * Die Argumente für das Programm der App. Unter Linux startet Chromium sonst nicht ohne X-Server oder Wayland, und der
 * Schalter wirkt nur auf der Kommandozeile, nicht aus dem Code (`app.commandLine` ist dafür zu spät).
 */
export function mcpServerArguments({ kind, entry, profile, system }: ServerArguments): string[] {
  return [
    ...(entry === undefined ? [] : [entry]),
    `${MCP_SERVER_SWITCH}=${kind}`,
    `--user-data-dir=${profile}`,
    ...(system === 'linux' ? ['--ozone-platform=headless'] : [])
  ]
}
