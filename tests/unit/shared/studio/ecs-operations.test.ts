import { expect, it, vi } from 'vitest'
import { toolNameOf } from '@src/shared/agent-api/define-operation'
import { KERNEL_OPERATIONS } from '@src/shared/agent-api/kernel-operations'
import { callEcs, ecsOperations } from '@src/shared/studio/ecs-operations'
import { recordMarking } from '@src/shared/studio/marking-replay'
import { answerMcp } from '@src/shared/studio/studio-mcp'

const probe = { top: 95, second: 64, keyed: true }
const record = recordMarking([95, 64, true], 32)
const examples = {
  list: {},
  inspect: {},
  simulate: probe,
  explain: probe,
  draft: { expectedRevision: 0, gap: 32 },
  replay: { record: 'value' in record ? record.value : '' }
}
it.each(ecsOperations)('liefert für $id dieselbe Antwort über MCP und direkten Aufruf', async (entry) => {
  const input = examples[entry.cli]
  const actual = callEcs(entry.id, input)
  if ('reason' in actual) throw Error(actual.reason)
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
  const edited = callEcs('ecs.draft', examples.draft)
  if ('reason' in edited || !('source' in edited.result)) throw Error('Kopie fehlt')
  const { source } = edited.result
  expect(callEcs('ecs.explain', { ...probe, source })).toMatchObject({ result: { decision: 'ambiguous', revision: 1 } })
  expect(callEcs('ecs.draft', { ...examples.draft, source })).toEqual({ reason: 'conflict' })
  expect(callEcs('ecs.explain', probe)).toMatchObject({ result: { decision: 'attached', revision: 0 } })
})
it('verweigert fremde Ziele, ungültige Zahlen und unbekannte Versionen ohne Zugriff auf Projektdateien', () => {
  for (const input of [{ environment: '/a' }, { version: 2 }, { source: { revision: 1, draft: '{}' } }]) {
    expect(callEcs('ecs.inspect', input)).toEqual({ reason: 'invalid' })
  }
  expect(callEcs('ecs.simulate', { ...probe, second: 96 })).toEqual({ reason: 'invalid' })
  expect(callEcs('ecs.write', {})).toEqual({ reason: 'unknown-operation' })
})
it('trägt nie den Namen eines Werkzeugs am Server minimap, das anders wirkt', () => {
  const effects = new Map(KERNEL_OPERATIONS.map(({ id, effect }) => [toolNameOf(id), effect]))
  const clashing = ecsOperations.filter(({ tool, effect }) => effects.has(tool) && effects.get(tool) !== effect)
  expect(clashing.map(({ tool }) => tool)).toEqual([])
})
