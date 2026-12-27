/**
 * Die Vorschau eines Aufrufs (cli-aufrufe/08): dieselbe Zusammensetzung wie der Start, Werte je Aufruf als Platzhalter,
 * geheime Werte nie.
 */
import { describe, expect, it } from 'vitest'
import { composeCall } from '@src/shared/cli-calls/compose'
import { previewCall } from '@src/shared/cli-calls/preview'
import { placeholder } from '@src/shared/cli-calls/values'
import type { PathOverrides } from '@src/shared/cli-calls/types'

const overrides: PathOverrides = {
  entries: { 'safe-mode': 'present', 'no-chrome': 'absent' },
  extra: ['--add-dir', '../docs'],
  env: [
    { name: 'HTTPS_PROXY', value: 'http://127.0.0.1:3128' },
    { name: 'API_KEY', value: 'geheim-geheim-geheim-1', secret: true }
  ]
}
/** Setzt in die Argumente der Vorschau die Werte je Aufruf ein. */
const filled = (args: readonly string[], values: Readonly<Record<string, { value: string }>>): string[] =>
  args.map((arg) =>
    Object.entries(values).reduce(
      (text, [id, { value }]) => text.replace(JSON.stringify(placeholder(id)), value).replace(placeholder(id), value),
      arg
    )
  )

describe('Vorschau (cli-aufrufe/08)', () => {
  it('mit eingesetzten Werten gleich dem gestarteten Aufruf', () => {
    const preview = previewCall('claude.chat', overrides)
    if ('reason' in preview) throw new Error(preview.reason)
    const ids = preview.args.flatMap((arg) => [...arg.matchAll(/<([a-z-]+)>/g)].map(([, id]) => id!))
    // Eine Zahl passt als Text und als JSON.
    const values = Object.fromEntries(ids.map((id, index) => [id, { value: String(100 + index) }]))
    const plan = composeCall('claude.chat', overrides, { values, input: { kind: 'stream-json', value: '' } })
    if ('reason' in plan) throw new Error(plan.reason)
    expect(filled(preview.args, values)).toEqual(plan.args)
    expect(preview.args).toContain('--safe-mode')
    expect(preview.args).not.toContain('--no-chrome')
    expect(preview.args).toEqual(expect.arrayContaining(['--add-dir', '../docs', '--model', '<model>']))
    expect(preview.stdin).toBe('<mcp-set-servers>\n<prompt>')
  })

  it('verbirgt geheime Zusatzvariablen und Tokens ganz, zeigt Minimaps eigene als fest (Q22)', () => {
    const preview = previewCall('claude.chat', overrides)
    if ('reason' in preview) throw new Error(preview.reason)
    expect(preview.env.filter((item) => !item.name.startsWith('MINIMAP_MCP'))).toEqual([
      { name: 'HTTPS_PROXY', value: 'http://127.0.0.1:3128', secret: false, fixed: false },
      { name: 'API_KEY', value: '…', secret: true, fixed: false },
      { name: 'MINIMAP_AGENT_TOKEN', value: '…', secret: true, fixed: true },
      { name: 'MINIMAP_AGENT_DOOR', value: '<agent-door>', secret: false, fixed: true },
      // Nur ein weiteres Konto bekommt seinen Ordner (mehrere-konten/04).
      { name: 'CLAUDE_CONFIG_DIR', value: '<config-dir>', secret: false, fixed: true }
    ])
    expect(JSON.stringify(preview)).not.toMatch(/geheim-geheim/)
    expect(preview.inherits).toContain('HTTPS_PROXY')
  })

  it('jeder Wert je Aufruf als Platzhalter, Variablen von Minimap ohne Wert', () => {
    const preview = previewCall('claude.turn', {})
    if ('reason' in preview) throw new Error(preview.reason)
    expect(preview.args).toEqual(expect.arrayContaining(['--model', '<model>', '--session-id', '<session-id>']))
    expect(preview.args.join(' ')).toContain('"permissions":"<permissions>"')
    expect(preview.stdin).toBe('<prompt>')
    expect(preview.env.find((item) => item.name === 'MINIMAP_MCP_TOKEN')).toEqual({
      name: 'MINIMAP_MCP_TOKEN',
      value: '…',
      secret: true,
      fixed: true
    })
  })

  it('jeder Weg des Katalogs lässt sich zeigen; RPC von Codex nur lesend', () => {
    for (const path of ['codex.chat', 'codex.terminal', 'antigravity.turn', 'claude.background', 'minimap.inbox'])
      expect(previewCall(path, {}), path).toMatchObject({ path })
    expect(previewCall('codex.chat', {})).toMatchObject({ rpc: expect.any(Object) })
    expect(previewCall('claude.unbekannt', {})).toEqual({ reason: 'path-unsupported' })
  })

  it('weist eine Abweichung, die Minimap nicht zulässt, mit ihrem Grund ab', () => {
    expect(previewCall('claude.chat', { extra: ['--permission-mode', 'x'] })).toEqual({ reason: 'flag-locked' })
  })
})
