// Der Startschalter `--minimap-mcp-server=interactions` (agent-driven-interactions/02, Spec-Review P1-9): Der
// Server-Modus der App betreibt `minimap-interactions` über stdio, mit der beobachteten Eingabe statt `process.stdin`
// (Electron liefert dort unter Windows sofort EOF), mit Umgebung, Prozess-IDs und Ordner.
import { PassThrough } from 'node:stream'
import { expect, it, vi } from 'vitest'
import { mcpServerArguments, mcpServerKind } from '@src/shared/mcp/server-switch'

const run = vi.fn(async (_io: object) => undefined)
const input = new PassThrough()
vi.mock('@src/main/adapters/interactions-mcp/server-run', () => ({ runInteractionsServer: run }))
vi.mock('@src/main/adapters/process-input', () => ({ processInput: () => input }))
vi.mock('@modelcontextprotocol/sdk/server/stdio.js', () => ({
  StdioServerTransport: class {
    readonly kind = 'stdio'
    readonly stdin: unknown
    readonly stdout: unknown
    constructor(stdin: unknown, stdout: unknown) {
      this.stdin = stdin
      this.stdout = stdout
    }
  }
}))

it('erkennt die Art „interactions“ aus den Argumenten des Hosts', () => {
  const args = mcpServerArguments({ kind: 'interactions', entry: 'index.js', profile: 'profil', system: 'win32' })
  expect(mcpServerKind(args)).toBe('interactions')
})

it('startet über stdio mit der beobachteten Eingabe, Umgebung, Prozess-IDs und Ordner', async () => {
  const { serveMcpOnProcess } = await import('@src/main/adapters/mcp-server-process')
  await serveMcpOnProcess('interactions')
  const [io] = run.mock.calls[0] as [Record<string, unknown>]
  expect(io).toMatchObject({
    env: process.env,
    transport: { kind: 'stdio', stdout: process.stdout },
    pid: process.pid,
    ppid: process.ppid,
    cwd: process.cwd()
  })
  // Transport und Ende lesen denselben Strom, nicht `process.stdin`.
  expect(io['input']).not.toBe(process.stdin)
  expect((io['transport'] as { stdin: unknown }).stdin).toBe(io['input'])
})
