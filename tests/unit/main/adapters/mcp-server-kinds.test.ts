/**
 * Der Server-Modus der App startet je Art genau einen Server (`serveMcpOnProcess`), mit der beobachteten Eingabe statt
 * `process.stdin`: Electron liefert dort unter Windows sofort EOF.
 */
import { PassThrough } from 'node:stream'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { serveMcpOnProcess } from '@src/main/adapters/mcp-server-process'
import type { McpServerKind } from '@src/shared/mcp/server-switch'

const runs = vi.hoisted(() => {
  const run = () => vi.fn(async (..._args: unknown[]) => undefined)
  return { studio: run(), extensions: run(), minimap: run(), 'work-contexts': run(), folder: run() }
})
vi.mock('@src/main/adapters/process-input', () => ({ processInput: () => new PassThrough() }))
vi.mock('@src/main/adapters/studio-tool/server-run', () => ({ runStudioServer: runs.studio }))
vi.mock('@src/main/adapters/extension-tools/server-run', () => ({ runExtensionToolsServer: runs.extensions }))
vi.mock('@src/main/adapters/agent-api-stdio/serve', () => ({ runAgentApiStdio: runs.minimap }))
vi.mock('@src/main/adapters/work-context-mcp/server-run', () => ({ runWorkContextServer: runs['work-contexts'] }))
vi.mock('@src/main/adapters/folder-tools/server-run', () => ({ runFolderToolsServer: runs.folder }))

const folderTools = () => ({ list: () => [], call: vi.fn() })
const place = { cwd: process.cwd() }
const processIds = { pid: process.pid, ppid: process.ppid }

describe('Server-Modus: ein Server je Art', () => {
  beforeEach(() => vi.clearAllMocks())

  it.each<[McpServerKind, object]>([
    ['studio', { ...place, ...processIds }],
    ['extensions', {}],
    ['minimap', place],
    ['work-contexts', { ...place, ...processIds, stdout: process.stdout }],
    ['folder', {}]
  ])('„%s“ startet nur seinen Server', async (kind, more) => {
    await serveMcpOnProcess(kind, folderTools)
    const started = Object.entries(runs).filter(([, run]) => run.mock.calls.length > 0)
    expect(started.map(([name]) => name)).toEqual([kind])
    const [io, tools] = runs[kind].mock.calls[0]!
    expect(io).toMatchObject({ env: process.env, ...more })
    expect(io).toHaveProperty('stdin')
    expect((io as { stdin: unknown }).stdin).not.toBe(process.stdin)
    expect(tools).toBe(kind === 'folder' ? folderTools : undefined)
  })
})
