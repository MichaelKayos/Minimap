/** Zeilen von Claude und ein Leser dafür, für die Tests der Ausgabe. */
import * as v from 'valibot'
import { vi } from 'vitest'
import { readOutput } from '@src/main/adapters/claude-native/output'
import { nativeSessionId, tool } from '@src/shared/sessions/native-values'

export const session_id = v.parse(nativeSessionId, '88f7d8ac-a8ab-4455-a44c-e763aa8213e5')
export const init = {
  type: 'system',
  subtype: 'init',
  session_id,
  tools: ['Read', 'Grep', 'Glob', 'AskUserQuestion'],
  apiKeySource: 'none',
  mcp_servers: []
}
export const editInit = { ...init, tools: [...init.tools, 'Edit', 'Write'] }
export const terminal = { type: 'result', session_id, subtype: 'success', is_error: false, result: 'Fertig' }
export const assistant = (...content: object[]) => ({ session_id, type: 'assistant', message: { content } })
export const toolUse = (id: string, name: string, input: object) => ({ type: 'tool_use', id, name, input })
export const toolResult = (tool_use_id: string, is_error = false) => ({
  session_id,
  type: 'user',
  message: { content: [{ type: 'tool_result', tool_use_id, is_error, content: 'privat' }] }
})
export const partial = (content_block: object) => ({
  session_id,
  type: 'stream_event',
  event: { type: 'content_block_start', content_block }
})
export const exit = { exitCode: 0, stderr: '' }
export const edit = toolUse('e', 'Edit', { file_path: '/repo/main.ts', old_string: 'privat', new_string: 'neu' })
export const read = toolUse('r', 'Read', { file_path: '/repo/a.txt' })
export const denial = { tool_name: 'Edit', tool_use_id: 'e', tool_input: edit.input }
export const line = (data: unknown) => JSON.stringify(data) + '\n'

export function setup(profile: 'read-only' | 'approval' = 'read-only', shell = false, agentApi = false) {
  const trace: string[] = []
  const calls: v.InferOutput<typeof tool>[] = []
  const initialized = vi.fn(() => trace.push('init'))
  const control = vi.fn((_data: unknown) => trace.push('control'))
  const result = vi.fn(() => trace.push('result'))
  const denied = vi.fn((_id: string) => false)
  const serverMissing = vi.fn()
  const send = vi.fn()
  const stop = vi.fn()
  const consumption = vi.fn()
  const output = readOutput(session_id, send, stop, {
    consumption,
    profile,
    shell,
    agentApi,
    serverMissing,
    initialized,
    control,
    result,
    denied,
    activity: (item) => {
      calls.push(v.parse(tool, item))
      trace.push(item.status)
    },
    settled: (id) => trace.push(id)
  })
  function write(...items: unknown[]) {
    for (const item of items) output.read(line(item))
  }
  return { output, write, send, stop, initialized, control, result, calls, trace, denied, serverMissing, consumption }
}
