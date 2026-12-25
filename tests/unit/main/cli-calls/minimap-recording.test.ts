/**
 * Aufzeichnung der Aufrufe von Minimaps eigenen Prozessen (cli-aufrufe/06): der MCP-Server der App
 * (`<app> --minimap-mcp-server=<art> --user-data-dir=…`) je Art, Paket oder Entwicklung und System, die Einträge, die
 * Minimap daraus für Claude und Codex schreibt, wie vor der Migration auf den Katalog, unter
 * `fixtures/cli-aufrufe/minimap-mcp-server/`; der Eintrag des Inbox-Programms für Clients steht in
 * `tests/unit/main/ipc/routes/inbox-access-recording.test.ts`. Neu geschrieben wird nur mit `UPDATE_GOLDEN=1`.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { expect, it } from 'vitest'
import {
  claudeServersRequest,
  claudeSessionServerConfig,
  claudeSessionServerFile,
  codexTerminalServerConfig
} from '@src/shared/agent-api/session-server'
import { absolutePath } from '@src/shared/brands'
import { codexThreadConfig } from '@src/shared/cli-calls/codex'
import { mcpServerArguments, type McpServerKind } from '@src/shared/mcp/server-switch'

const ROOT = join(import.meta.dirname, '../../../../fixtures/cli-aufrufe')

function expectRecorded(name: string, value: unknown) {
  const file = join(ROOT, name + '.json')
  const bytes = JSON.stringify(value, null, 2) + '\n'
  if (process.env['UPDATE_GOLDEN'] === '1') {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, bytes)
  }
  expect(bytes, 'Aufzeichnung ' + name).toBe(readFileSync(file, 'utf8'))
}

const KINDS: readonly McpServerKind[] = ['studio', 'extensions', 'minimap', 'work-contexts', 'folder']
const SYSTEMS = ['win32', 'darwin', 'linux'] as const

it('MCP-Server der App wie aufgezeichnet: je Art, Paket oder Entwicklung und System', () => {
  const calls = KINDS.flatMap((kind) =>
    SYSTEMS.flatMap((system) =>
      [undefined, '/repo/out/main/index.js'].map((entry) => ({
        kind,
        system,
        entry: entry ?? null,
        args: mcpServerArguments({ kind, system, profile: '/daten/server', ...(entry ? { entry } : {}) })
      }))
    )
  )
  expectRecorded('minimap-mcp-server/argumente', calls)
})

it('Einträge für Claude (stdin, Datei, Gedanke) und Codex (`config` des Threads, `-c` im Terminal) wie aufgezeichnet', () => {
  const server = {
    command: '/opt/Minimap/minimap',
    args: mcpServerArguments({ kind: 'minimap', profile: '/daten/agent-api/server/server', system: 'linux' })
  }
  const variables = { MINIMAP_AGENT_TOKEN: 'TOKEN', MINIMAP_AGENT_DOOR: 'TUER' }
  expectRecorded('minimap-mcp-server/eintraege', {
    claudeStdin: JSON.parse(claudeServersRequest(server)) as unknown,
    claudeDatei: JSON.parse(claudeSessionServerFile(server, variables)) as unknown,
    claudeGedanke: claudeSessionServerConfig(server),
    codexThread: codexThreadConfig({ server, variables }, absolutePath('/projekt')),
    codexTerminal: codexTerminalServerConfig(server, 'TUER', '/projekt')
  })
})
