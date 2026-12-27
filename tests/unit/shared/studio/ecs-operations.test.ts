import { expect, it, vi } from 'vitest'
import { callEcs, ecsCli, ecsOperations } from '@src/shared/studio/ecs-operations'
import { recordMarking } from '@src/shared/studio/marking-replay'
import { answerMcp } from '@src/shared/studio/studio-mcp'

const probe = { top: 95, second: 64, keyed: true }
const record = recordMarking([95, 64, true], 32)
const examples = {
  list: {},
  inspect: {},
  simulate: probe,
  explain: probe,
  edit: { expectedRevision: 0, gap: 32 },
  replay: { record: 'value' in record ? record.value : '' }
}
it.each(ecsOperations)('liefert für $id dieselbe Antwort über CLI, MCP und direkten Aufruf', async (entry) => {
  const input = examples[entry.cli]
  const actual = callEcs(entry.id, input)
  if ('reason' in actual) throw Error(actual.reason)
  expect(ecsCli([entry.cli, JSON.stringify(input)])).toEqual(actual)
  const gateway = vi.fn()
  const response = await answerMcp(
    JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: entry.tool, arguments: input } }),
    gateway
  )
  expect(response).toEqual({
    jsonrpc: '2.0',
    id: 1,
    result: { content: [{ type: 'text', text: JSON.stringify(actual.result) }] }
  })
  expect(gateway).not.toHaveBeenCalled()
})
it('entscheidet auf der gelieferten Kopie und weist veraltete Änderungen zurück', () => {
  const edited = callEcs('ecs.edit', examples.edit)
  if ('reason' in edited || !('source' in edited.result)) throw Error('Kopie fehlt')
  const { source } = edited.result
  expect(callEcs('ecs.explain', { ...probe, source })).toMatchObject({ result: { decision: 'ambiguous', revision: 1 } })
  expect(callEcs('ecs.edit', { ...examples.edit, source })).toEqual({ reason: 'conflict' })
  expect(callEcs('ecs.explain', probe)).toMatchObject({ result: { decision: 'attached', revision: 0 } })
  expect(ecsCli(['inspect'])).toEqual(callEcs('ecs.inspect', {}))
})
it('verweigert fremde Ziele, ungültige Zahlen und unbekannte Versionen ohne Zugriff auf Projektdateien', () => {
  for (const input of [{ environment: '/a' }, { version: 2 }, { source: { revision: 1, draft: '{}' } }]) {
    expect(callEcs('ecs.inspect', input)).toEqual({ reason: 'invalid' })
  }
  expect(callEcs('ecs.simulate', { ...probe, second: 96 })).toEqual({ reason: 'invalid' })
  expect(ecsCli(['edit', '{'])).toEqual({ reason: 'invalid' })
  expect(ecsCli(['inspect', '{}', 'extra'])).toEqual({ reason: 'invalid' })
  expect(ecsCli(['write'])).toEqual({ reason: 'unknown-operation' })
})
