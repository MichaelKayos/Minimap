/**
 * Der Startschalter der MCP-Prozesse „studio“ und „extensions“ (Spec-Review P1-9): Das Programm der App startet
 * selbst als stdio-Server, ohne `ELECTRON_RUN_AS_NODE`, weil das ausgelieferte Paket die Fuse `runAsNode` abschaltet.
 */
import { describe, expect, it } from 'vitest'
import { asksForMcpServer, MCP_SERVER_SWITCH, mcpServerArguments, mcpServerKind } from '@src/shared/mcp/server-switch'

describe('Startschalter der MCP-Prozesse', () => {
  it('erkennt die Art im Schalter, egal wo er in der Kommandozeile steht', () => {
    expect(mcpServerKind(['/opt/Minimap/minimap', `${MCP_SERVER_SWITCH}=extensions`])).toBe('extensions')
    expect(mcpServerKind(['electron', '/repo/out/main/index.js', '--x', `${MCP_SERVER_SWITCH}=studio`])).toBe('studio')
    expect(mcpServerKind(['/opt/Minimap/minimap', `${MCP_SERVER_SWITCH}=minimap`])).toBe('minimap')
    // Der Zugang der Arbeitsstände (M15, Ticket 69) läuft über denselben Schalter.
    expect(mcpServerKind(['/opt/Minimap/minimap', `${MCP_SERVER_SWITCH}=work-contexts`])).toBe('work-contexts')
    // Die Ordnerwerkzeuge eines Agenten-Turns (agent-inbox/17).
    expect(mcpServerKind(['/opt/Minimap/minimap', `${MCP_SERVER_SWITCH}=folder`])).toBe('folder')
  })

  it('der Schalter mit einer Art, die es nicht mehr gibt, ist eine Bitte um einen Server, nie die App (agenten-zugriff/28)', () => {
    const old = ['minimap', `${MCP_SERVER_SWITCH}=interactions`]
    expect(mcpServerKind(old)).toBeUndefined()
    expect(asksForMcpServer(old)).toBe(true)
    expect(asksForMcpServer(['minimap', `${MCP_SERVER_SWITCH}=`])).toBe(true)
    expect(asksForMcpServer(['minimap', '--safe-mode'])).toBe(false)
  })

  it('kennt ohne Schalter, ohne Art oder mit fremder Art keinen Server', () => {
    expect(mcpServerKind(['minimap'])).toBeUndefined()
    expect(mcpServerKind(['minimap', MCP_SERVER_SWITCH])).toBeUndefined()
    expect(mcpServerKind(['minimap', `${MCP_SERVER_SWITCH}=`])).toBeUndefined()
    expect(mcpServerKind(['minimap', `${MCP_SERVER_SWITCH}=shell`])).toBeUndefined()
    expect(mcpServerKind(['minimap', `--other${MCP_SERVER_SWITCH}=studio`])).toBeUndefined()
  })

  it('im Paket: nur Schalter und eigenes Profil, kein Skript', () => {
    expect(
      mcpServerArguments({ kind: 'extensions', profile: '/daten/extension-tools/server', system: 'darwin' })
    ).toEqual([`${MCP_SERVER_SWITCH}=extensions`, '--user-data-dir=/daten/extension-tools/server'])
  })

  it('beim Entwickeln zuerst das Hauptbündel, das Electron laden soll', () => {
    expect(
      mcpServerArguments({ kind: 'studio', entry: '/repo/out/main/index.js', profile: 'C:\\p', system: 'win32' })
    ).toEqual(['/repo/out/main/index.js', `${MCP_SERVER_SWITCH}=studio`, '--user-data-dir=C:\\p'])
  })

  it('unter Linux ohne Anzeige: Chromium startet ohne X-Server oder Wayland', () => {
    expect(mcpServerArguments({ kind: 'extensions', profile: '/p', system: 'linux' })).toContain(
      '--ozone-platform=headless'
    )
  })
})
