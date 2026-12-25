import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { answerMcp, type StudioCall } from '@src/shared/studio/studio-mcp'
import {
  fileInside,
  pipeRequestSchema,
  reportResultSchema,
  STUDIO_ALLOWED_TOOLS,
  studioMcpConfig
} from '@src/shared/studio/studio-tool'

const task = 'ho-01m9j8wh4r6m9wcn36'
const feedback = 'an-01m9j631vryj1tbam6'

describe('Schalter und Konfiguration für Claude im Terminal (S4)', () => {
  it('nur die Werkzeuge des Servers „studio“, einzeln genannt (design-studio/20, Dev-Browser aus 61)', () => {
    expect(STUDIO_ALLOWED_TOOLS).toEqual([
      'mcp__studio__report_result',
      'mcp__studio__check_snapshot',
      'mcp__studio__check_expect',
      'mcp__studio__check_capture',
      'mcp__studio__check_open',
      'mcp__studio__check_click',
      'mcp__studio__check_fill',
      'mcp__studio__check_select',
      'mcp__studio__check_scroll',
      'mcp__studio__dev_resize',
      'mcp__studio__dev_refresh',
      'mcp__studio__open_dev_browser',
      'mcp__studio__dev_status',
      'mcp__studio__dev_close',
      'mcp__studio__dev_feedback'
    ])
  })

  it('das Token steht nur in env der Datei', () => {
    const text = studioMcpConfig(
      { command: 'minimap', args: ['server.js'], env: { A: '1' } },
      '\\\\.\\pipe\\x',
      'TOKEN'
    )
    expect(JSON.parse(text)).toEqual({
      mcpServers: {
        studio: {
          type: 'stdio',
          command: 'minimap',
          args: ['server.js'],
          env: { A: '1', MINIMAP_STUDIO_PIPE: '\\\\.\\pipe\\x', MINIMAP_STUDIO_TOKEN: 'TOKEN' }
        }
      }
    })
  })
})

describe('Eingabe von report_result (Valibot im Gateway)', () => {
  it('nimmt Auftrag, Rückmeldung, Änderung, Dateien, offene Punkte und Prüfung', () => {
    const parsed = v.parse(reportResultSchema, {
      task,
      feedback,
      change: ' Knopf\n größer ',
      files: ['index.html'],
      openPoints: ['Farbe'],
      check: 'angesehen'
    })
    expect(parsed).toEqual({
      task,
      feedback,
      change: 'Knopf größer',
      files: ['index.html'],
      openPoints: ['Farbe'],
      check: 'angesehen'
    })
  })

  it.each([
    ['ohne Änderung', { task, feedback }],
    ['leere Änderung', { task, feedback, change: '  ' }],
    ['falsche Auftrags-ID', { task: 'ho-1', feedback, change: 'x' }],
    ['falsche Rückmeldungs-ID', { task, feedback: 'R1', change: 'x' }],
    ['Dateien kein Feld', { task, feedback, change: 'x', files: 'index.html' }]
  ])('weist ab: %s', (_name, input) => {
    expect(v.safeParse(reportResultSchema, input).success).toBe(false)
  })

  it('liest die Nachrichten an das Gateway', () => {
    expect(v.safeParse(pipeRequestSchema, { id: 1, op: 'redeem', token: 't', pid: 1, ppid: 2, cwd: '/' }).success).toBe(
      true
    )
    expect(v.safeParse(pipeRequestSchema, { id: 1, op: 'call', tool: 'report_result', input: {} }).success).toBe(true)
    expect(v.safeParse(pipeRequestSchema, { id: 1, op: 'write' }).success).toBe(false)
  })
})

describe('Dateien innerhalb der Umgebung', () => {
  it.each([
    ['/p/env', 'index.html', 'posix', true],
    ['/p/env', 'src/a.ts', 'posix', true],
    ['/p/env', '/p/env/src/a.ts', 'posix', true],
    ['/p/env', '../project-b/x.html', 'posix', false],
    ['/p/env', '/p/other/x.html', 'posix', false],
    ['C:\\p\\env', 'src\\a.ts', 'win32', true],
    ['C:\\p\\env', 'c:/P/env/a.ts', 'win32', true],
    ['C:\\p\\env', '..\\b\\x.html', 'win32', false],
    ['C:\\p\\env', '\\x.html', 'win32', false],
    ['C:\\p\\env', 'D:x.html', 'win32', false]
  ] as const)('%s + %s (%s): %s', (root, file, platform, inside) => {
    expect(fileInside(root, file, platform)).toBe(inside)
  })
})

describe('MCP über stdio', () => {
  const calls: { tool: string; input: unknown }[] = []
  const call: StudioCall = async (tool, input) => {
    calls.push({ tool, input })
    return tool === 'report_result' ? { ok: true, result: { accepted: true } } : { reason: 'unknown-tool' }
  }
  const ask = async (message: object) => answerMcp(JSON.stringify(message), call)

  it('initialize, ping und tools/list', async () => {
    expect(
      await ask({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } })
    ).toEqual({
      jsonrpc: '2.0',
      id: 1,
      result: {
        protocolVersion: '2025-03-26',
        capabilities: { tools: {} },
        serverInfo: { name: 'minimap-studio', version: '1.0.0' }
      }
    })
    expect(await ask({ jsonrpc: '2.0', id: 2, method: 'ping' })).toEqual({ jsonrpc: '2.0', id: 2, result: {} })
    const listed = (await ask({ jsonrpc: '2.0', id: 3, method: 'tools/list' })) as {
      result: { tools: { name: string }[] }
    }
    expect(listed.result.tools.map(({ name }) => name)).toEqual([
      'report_result',
      'check_snapshot',
      'check_expect',
      'check_capture',
      'check_open',
      'check_click',
      'check_fill',
      'check_select',
      'check_scroll',
      'dev_resize',
      'dev_refresh',
      'open_dev_browser',
      'dev_status',
      'dev_close',
      'dev_feedback',
      'ecs_list',
      'ecs_inspect',
      'ecs_draft',
      'ecs_simulate',
      'ecs_explain',
      'ecs_replay'
    ])
  })

  it('reicht Aufrufe weiter und zeigt eine Abweisung als Wort', async () => {
    expect(
      await ask({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'report_result', arguments: { a: 1 } } })
    ).toEqual({
      jsonrpc: '2.0',
      id: 4,
      result: { content: [{ type: 'text', text: '{"accepted":true}' }] }
    })
    expect(await ask({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'write_file' } })).toEqual({
      jsonrpc: '2.0',
      id: 5,
      result: { isError: true, content: [{ type: 'text', text: 'refused: unknown-tool' }] }
    })
    expect(calls).toEqual([
      { tool: 'report_result', input: { a: 1 } },
      { tool: 'write_file', input: {} }
    ])
  })

  it('Benachrichtigungen ohne Antwort; Unbekanntes als Fehler', async () => {
    expect(await ask({ jsonrpc: '2.0', method: 'notifications/initialized' })).toBeUndefined()
    expect(await ask({ jsonrpc: '2.0', id: 6, method: 'resources/list' })).toMatchObject({ error: { code: -32601 } })
    expect(await answerMcp('kein json', call)).toMatchObject({ id: null, error: { code: -32700 } })
  })
})
