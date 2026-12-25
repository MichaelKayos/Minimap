/** Der MCP-Server „folder“ über seine Zeilen (agent-inbox/17): Liste, Antworten, Bilder und Gründe. */
import { mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { runFolderToolsServer } from '@src/main/adapters/folder-tools/server-run'
import type { ToolListing, ToolRegistry, ToolStep } from '@src/main/ports/local-tools'
import { FOLDER_SERVER_VARIABLE, FOLDER_SERVER_WRITES } from '@src/shared/mcp/folder-server'

let folder: string
beforeAll(async () => {
  folder = await realpath(await mkdtemp(join(tmpdir(), 'minimap-folder-server-')))
})
afterAll(() => rm(folder, { recursive: true, force: true }))

const listing = (name: string, approval: ToolListing['approval']): ToolListing => ({
  name,
  description: name,
  inputSchema: { type: 'object' },
  source: 'own',
  approval
})
const steps: Record<string, ToolStep> = {
  read_file: { kind: 'result', result: { text: '1\teins' } },
  grep: { kind: 'result', result: { reason: 'outside' } },
  view_image: { kind: 'result', result: { text: 'a.png', images: [{ mimeType: 'image/png', data: 'AAAA' }] } },
  write_file: { kind: 'approval', preview: undefined, apply: () => Promise.reject(new Error('nie')) }
}

async function served(env: Record<string, string>, ...calls: { method: string; params?: object }[]) {
  const seen: string[] = []
  const registry: ToolRegistry = {
    list: () => [listing('read_file', 'none'), listing('write_file', 'required')],
    call: async (name, _input, context) => {
      seen.push(context.folder)
      return steps[name]!
    }
  }
  const stdin = new PassThrough()
  const lines: string[] = []
  const done = runFolderToolsServer({ env, stdin, write: (text) => void lines.push(text) }, () => registry)
  calls.forEach((message, id) => stdin.write(JSON.stringify({ jsonrpc: '2.0', id, ...message }) + '\n'))
  // Das Ende der Eingabe bricht ab, was noch läuft; der Client wartet vorher auf seine Antworten.
  await Promise.race([done, vi.waitFor(() => expect(lines).toHaveLength(calls.length))])
  stdin.end()
  await done
  return { seen, answers: lines.map((line) => JSON.parse(line).result) }
}
const tool = (name: string) => ({ method: 'tools/call', params: { name, arguments: {} } })

it('nennt nur Werkzeuge ohne Freigabe und führt sie im gesetzten Ordner aus', async () => {
  const { answers, seen } = await served(
    { [FOLDER_SERVER_VARIABLE]: folder },
    { method: 'tools/list' },
    tool('read_file')
  )
  expect(answers[0].tools).toEqual([
    {
      name: 'read_file',
      description: 'read_file',
      inputSchema: { type: 'object' },
      annotations: { readOnlyHint: true, openWorldHint: false }
    }
  ])
  expect(answers[1]).toEqual({ content: [{ type: 'text', text: '1\teins' }] })
  expect(seen).toEqual([folder])
})

it('nennt den Grund als Satz und für den Client als Wert', async () => {
  const { answers } = await served({ [FOLDER_SERVER_VARIABLE]: folder }, tool('grep'), tool('write_file'))
  expect(answers[0]).toMatchObject({ isError: true, structuredContent: { reason: 'outside' } })
  expect(answers[0].content[0].text).toMatch(/^Error: /)
  expect(answers[1]).toMatchObject({ isError: true, structuredContent: { reason: 'denied' } })
})

it('gibt ein Bild als Bild weiter', async () => {
  const { answers } = await served({ [FOLDER_SERVER_VARIABLE]: folder }, tool('view_image'))
  expect(answers[0].content).toEqual([
    { type: 'text', text: 'a.png' },
    { type: 'image', mimeType: 'image/png', data: 'AAAA' }
  ])
})

it.each([{}, { [FOLDER_SERVER_VARIABLE]: join(tmpdir(), 'gibt-es-nicht-4711') }])(
  'antwortet ohne lesbaren Ordner nicht (%o)',
  async (env) => {
    expect((await served(env, { method: 'initialize' })).answers).toEqual([])
  }
)

it.each([
  ['[]', []],
  ['["hooks"]', ['hooks']],
  [undefined, undefined],
  ['ja', undefined],
  ['{}', undefined]
])('%s schaltet das Schreiben mit %o', async (value, hooks) => {
  const seen: unknown[] = []
  const stdin = new PassThrough()
  const env = { [FOLDER_SERVER_VARIABLE]: folder, ...(value !== undefined && { [FOLDER_SERVER_WRITES]: value }) }
  const done = runFolderToolsServer({ env, stdin, write: () => {} }, (given) => {
    seen.push(given)
    return { list: () => [], call: async () => steps['grep']! }
  })
  stdin.end()
  await done
  expect(seen).toEqual([hooks])
})

/** Ein Server mit einem Werkzeug, das erst endet, wenn der Test es sagt; `writes` macht es zum schreibenden. */
function slow(writes: boolean, callMs?: number) {
  let finish: (step: ToolStep) => void = () => {}
  const stdin = new PassThrough()
  const lines: string[] = []
  const registry: ToolRegistry = {
    list: () => [{ ...listing('werkzeug', 'none'), ...(writes && { writes: true as const }) }],
    call: () => new Promise((resolve) => (finish = resolve))
  }
  const env = { [FOLDER_SERVER_VARIABLE]: folder }
  const done = runFolderToolsServer(
    { env, stdin, write: (text) => void lines.push(text) },
    () => registry,
    ...(callMs === undefined ? [] : [callMs])
  )
  const send = (message: object) => stdin.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n')
  send({ id: 7, ...tool('werkzeug') })
  return { stdin, lines, done, send, finish: () => finish(steps['read_file']!) }
}

it('beendet einen Aufruf mit seiner Frist und nennt den Grund', async () => {
  const { lines, stdin, done } = slow(false, 30)
  await expect.poll(() => lines.join('')).toContain('"reason":"timeout"')
  stdin.end()
  await done
})

it('bricht einen Aufruf ab, den der Client absagt', async () => {
  const { lines, stdin, done, send } = slow(false)
  await new Promise((resolve) => setTimeout(resolve, 50))
  send({ method: 'notifications/cancelled', params: { requestId: 7 } })
  await expect.poll(() => lines.join('')).toContain('"reason":"aborted"')
  stdin.end()
  await done
})

it('endet mit der Eingabe, auch wenn ein Aufruf noch läuft', async () => {
  const { stdin, done } = slow(false)
  await new Promise((resolve) => setTimeout(resolve, 50))
  stdin.end()
  await done
})

it('meldet ein begonnenes Schreiben mit seinem Ergebnis, nicht als abgebrochen', async () => {
  const { lines, stdin, done, send, finish } = slow(true)
  await new Promise((resolve) => setTimeout(resolve, 50))
  send({ method: 'notifications/cancelled', params: { requestId: 7 } })
  await new Promise((resolve) => setTimeout(resolve, 50))
  expect(lines).toEqual([])
  finish()
  stdin.end()
  await done
  expect(lines.join('')).toContain('eins')
})
