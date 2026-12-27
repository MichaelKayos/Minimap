import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import type { AbsolutePath } from '@src/shared/brands'
import { createToolRegistry, defineTool, ownTools, type ToolStep } from '@src/main/local-agent'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fakeTextSearch } from '@tests/fakes/text-search'

const context = { folder: '/arbeit' as AbsolutePath }

const echo = defineTool({
  name: 'echo',
  description: 'Gibt den Text zurück.',
  input: v.strictObject({ text: v.string() }),
  source: 'extensions',
  approval: 'none',
  run: async ({ text }) => ({ kind: 'result', result: { text } })
})

describe('Werkzeugregister (G8, G13)', () => {
  it('nennt die eigenen Werkzeuge mit Quelle, Freigabe und JSON-Schema', () => {
    const registry = createToolRegistry(ownTools({ files: memoryFiles({}), search: fakeTextSearch() }))
    expect(registry.list().map(({ name, source, approval }) => [name, source, approval])).toEqual([
      ['read_file', 'own', 'none'],
      ['list_dir', 'own', 'none'],
      ['search', 'own', 'none'],
      ['edit_file', 'own', 'required'],
      ['write_file', 'own', 'required']
    ])
    const read = registry.list()[0]
    expect(read?.inputSchema).toMatchObject({
      type: 'object',
      properties: { path: { type: 'string' }, offset: { type: 'integer' } },
      required: ['path']
    })
    expect(read?.description).toMatch(/200 lines/)
  })

  it('weist ein unbekanntes Werkzeug mit Grund ab', async () => {
    const registry = createToolRegistry([echo])
    expect(await registry.call('rm_rf', {}, context)).toEqual({ kind: 'result', result: { reason: 'unknown-tool' } })
  })

  it('weist eine Eingabe ab, die nicht zum Schema passt', async () => {
    const registry = createToolRegistry([echo])
    for (const input of [undefined, 'text', { text: 1 }, { text: 'a', extra: true }]) {
      expect(await registry.call('echo', input, context)).toEqual({
        kind: 'result',
        result: { reason: 'invalid-input' }
      })
    }
    expect(await registry.call('echo', { text: 'hallo' }, context)).toEqual({
      kind: 'result',
      result: { text: 'hallo' }
    })
  })

  it('behält bei gleichem Namen das zuerst angemeldete Werkzeug', async () => {
    const shadow = defineTool({ ...echo, name: 'echo', description: 'zweites', input: v.unknown(), run: echo.call })
    const registry = createToolRegistry([echo, shadow])
    expect(registry.list().map(({ description }) => description)).toEqual(['Gibt den Text zurück.'])
  })

  it('macht aus einem Werkzeug, das wirft, den Grund failed, auch in apply', async () => {
    const broken = defineTool({
      ...echo,
      name: 'broken',
      input: v.unknown(),
      run: async () => {
        throw new Error('kaputt')
      }
    })
    const late = defineTool({
      ...echo,
      name: 'late',
      source: 'foreign-mcp',
      approval: 'required',
      input: v.unknown(),
      run: async (): Promise<ToolStep> => ({
        kind: 'approval',
        preview: undefined,
        apply: async () => {
          throw new Error('kaputt')
        }
      })
    })
    const registry = createToolRegistry([broken, late])
    expect(await registry.call('broken', {}, context)).toEqual({ kind: 'result', result: { reason: 'failed' } })
    const step = await registry.call('late', {}, context)
    expect(step.kind).toBe('approval')
    if (step.kind === 'approval') expect(await step.apply()).toEqual({ reason: 'failed' })
  })
})
