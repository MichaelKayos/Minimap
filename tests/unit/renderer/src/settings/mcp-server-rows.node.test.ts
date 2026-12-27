import { describe, expect, it } from 'vitest'
import {
  callLabel,
  clientLabel,
  GLANCE_TOOL,
  endpointAction,
  isFailedOutcome,
  portDraftValid,
  serverRows,
  shownTokenLine,
  statusParts,
  tokenLine
} from '@src/renderer/src/settings/mcp-server-rows'
import type { McpMonitorSnapshot } from '@src/shared/mcp/monitor'
import { toolNameOf } from '@src/shared/agent-api/define-operation'
import { viewCapture } from '@src/shared/agent-api/operations/see-what-the-human-sees'

const TOKEN = 'mm_7Qf2xK9vR4tLp8WbN3cZ6hJdAAAAAAAAAAAAAAAAAAAAAAA'

const monitor: McpMonitorSnapshot = {
  clients: [
    { id: 1, server: 'extensions', name: 'claude-code', version: '2.4.1', since: 0, calls: 3 },
    { id: 2, server: 'inbox', name: null, version: null, since: 0, calls: 0 },
    { id: 3, server: 'extensions', name: 'codex-cli', version: null, since: 0, calls: 1 }
  ],
  servers: {
    extensions: {
      mounted: true,
      tools: ['extension_status'],
      callCount: 412,
      calls: [{ tool: 'extension_status', at: 0, durationMs: 4, outcome: 'ok' }]
    },
    inbox: { mounted: false, tools: [], callCount: 0, calls: [] },
    minimap: { mounted: true, tools: [], callCount: 0, calls: [] }
  }
}

describe('Zeilen der Gruppe „MCP-Server“ (mcp-server/07)', () => {
  it('je Server eine Zeile: extensions, inbox und minimap mit Pfad und Schalter, studio nur lesend ohne Pfad', () => {
    const rows = serverRows(monitor, { extensions: true, inbox: false, minimap: true })
    expect(rows.map(({ id, path, enabled }) => [id, path, enabled])).toEqual([
      ['extensions', '/mcp/extensions', true],
      ['inbox', '/mcp/inbox', false],
      ['minimap', '/mcp/minimap', true],
      ['studio', undefined, true]
    ])
    expect(rows[0]!.clients.map(({ id }) => id)).toEqual([1, 3])
    expect(rows[0]!.callCount).toBe(412)
    expect(rows[3]!.tools).toContain('report_result')
    expect(rows[3]!.clients).toEqual([])
  })

  it('Zustand als Wort: nur intern, aus, an; Zahlen nur, solange der Endpunkt läuft', () => {
    const [extensions, inbox, , studio] = serverRows(monitor, { extensions: true, inbox: false, minimap: true })
    expect(statusParts(studio!, true)).toEqual([{ kind: 'internal' }])
    expect(statusParts(inbox!, true)).toEqual([{ kind: 'off' }])
    expect(statusParts(extensions!, false)).toEqual([{ kind: 'on' }])
    expect(statusParts(extensions!, true)).toEqual([
      { kind: 'on' },
      { kind: 'clients', count: 2 },
      { kind: 'calls', count: 412 }
    ])
  })

  it('an, aber nicht eingehängt (etwa die Inbox aus): nicht verfügbar statt an, ohne Zahlen', () => {
    const [, inbox] = serverRows(monitor, { extensions: true, inbox: true, minimap: true })
    expect(inbox!.mounted).toBe(false)
    expect(statusParts(inbox!, true)).toEqual([{ kind: 'unavailable' }])
    expect(statusParts(inbox!, false)).toEqual([{ kind: 'unavailable' }])
  })

  it('Zeile zum Kopieren: export oder unter Windows die Form für PowerShell; gezeigt gekürzt (Q9, Q24)', () => {
    expect(tokenLine(TOKEN, false, 47615)).toBe(`export MINIMAP_MCP_TOKEN=${TOKEN}`)
    expect(tokenLine(TOKEN, true, 47615)).toBe(`$env:MINIMAP_MCP_TOKEN = "${TOKEN}"`)
    expect(shownTokenLine(TOKEN, false, 47615)).toBe('export MINIMAP_MCP_TOKEN=mm_7Qf2••••••••••')
    expect(shownTokenLine(TOKEN, false, 47615)).not.toContain(TOKEN.slice(7))
    expect(shownTokenLine(undefined, false, 47615)).toBe('export MINIMAP_MCP_TOKEN=••••••••••')
  })

  it('Zeile zum Kopieren mit anderem Port als 47615: auch MINIMAP_MCP_PORT, in beiden Formen', () => {
    expect(tokenLine(TOKEN, false, 47615)).toBe(`export MINIMAP_MCP_TOKEN=${TOKEN}`)
    expect(tokenLine(TOKEN, false, 50000)).toBe(`export MINIMAP_MCP_TOKEN=${TOKEN} MINIMAP_MCP_PORT=50000`)
    expect(tokenLine(TOKEN, true, 50000)).toBe(`$env:MINIMAP_MCP_TOKEN = "${TOKEN}"; $env:MINIMAP_MCP_PORT = "50000"`)
    expect(shownTokenLine(TOKEN, false, 50000)).toBe(
      'export MINIMAP_MCP_TOKEN=mm_7Qf2•••••••••• MINIMAP_MCP_PORT=50000'
    )
  })

  it('Port nur zwischen 1024 und 65535, nur Ziffern (Q10, Q26)', () => {
    expect(portDraftValid('47615')).toBe(true)
    expect(portDraftValid('1024')).toBe(true)
    expect(portDraftValid('65535')).toBe(true)
    expect(portDraftValid('1023')).toBe(false)
    expect(portDraftValid('65536')).toBe(false)
    expect(portDraftValid('4761a')).toBe(false)
    expect(portDraftValid('')).toBe(false)
    expect(portDraftValid('1e4')).toBe(false)
  })

  it('der Knopf je Zustand: Stoppen beim Starten und Laufen, erneut versuchen nach einem Fehler, sonst Starten', () => {
    expect(endpointAction({ state: 'running', port: 1 })).toBe('stop')
    expect(endpointAction({ state: 'starting', port: 1 })).toBe('stop')
    expect(endpointAction({ state: 'port-in-use', port: 1 })).toBe('retry')
    expect(endpointAction({ state: 'bind-failed', port: 1 })).toBe('retry')
    expect(endpointAction({ state: 'off' })).toBe('start')
    expect(endpointAction({ state: 'stopped' })).toBe('start')
  })

  it('Name des Clients mit Version, ohne clientInfo das Wort des Katalogs; rot nur Fehlschläge (Q27)', () => {
    expect(clientLabel(monitor.clients[0]!, 'unbekannt')).toBe('claude-code 2.4.1')
    expect(clientLabel(monitor.clients[2]!, 'unbekannt')).toBe('codex-cli')
    expect(clientLabel(monitor.clients[1]!, 'unbekannt')).toBe('unbekannt')
    expect(isFailedOutcome('tool-failed')).toBe(true)
    expect(isFailedOutcome('call-failed')).toBe(true)
    expect(isFailedOutcome('failed')).toBe(true)
    expect(isFailedOutcome('folder-not-open')).toBe(false)
    expect(isFailedOutcome('ok')).toBe(false)
  })

  it('ein gelungener Blick heißt „Blick aufgenommen“, sonst steht das Werkzeug da (agenten-zugriff/09)', () => {
    expect(GLANCE_TOOL).toBe(toolNameOf(viewCapture.id))
    expect(callLabel({ tool: GLANCE_TOOL, outcome: 'ok' }, 'Blick aufgenommen')).toBe('Blick aufgenommen')
    expect(callLabel({ tool: GLANCE_TOOL, outcome: 'window-hidden' }, 'Blick aufgenommen')).toBe('view_capture')
    expect(callLabel({ tool: 'view_show', outcome: 'ok' }, 'Blick aufgenommen')).toBe('view_show')
  })
})
