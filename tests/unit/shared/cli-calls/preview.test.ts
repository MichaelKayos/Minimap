/**
 * Die Vorschau eines Aufrufs (cli-aufrufe/08): dieselbe Zusammensetzung wie der Start, Werte je Aufruf als Platzhalter,
 * geheime Werte gekürzt.
 */
import { describe, expect, it } from 'vitest'
import { claudePrintValues } from '@src/shared/cli-calls/claude'
import { composeCall } from '@src/shared/cli-calls/compose'
import { placeholder, previewCall } from '@src/shared/cli-calls/preview'
import type { CallPlan, PathOverrides, PerCall } from '@src/shared/cli-calls/types'

const start = {
  sessionId: '8205d849-41ed-46ae-b51c-d64d21359215',
  config: { cwd: '/projekt', model: 'haiku', effort: 'medium', profile: 'workspace', shell: false }
} as never
const overrides: PathOverrides = {
  entries: { 'safe-mode': 'present', 'no-chrome': 'absent' },
  extra: ['--add-dir', '../docs'],
  env: [
    { name: 'HTTPS_PROXY', value: 'http://127.0.0.1:3128' },
    { name: 'API_KEY', value: 'geheim-geheim-geheim-1', secret: true }
  ]
}
const sample: PerCall = {
  values: claudePrintValues(start, false, false),
  input: { kind: 'stream-json', value: '{"type":"user"}\n' },
  env: { MINIMAP_AGENT_TOKEN: 'mma_abcdefghijklmnopqrstuvwxyz', MINIMAP_AGENT_DOOR: '/tmp/door' }
}

/** Setzt in die Argumente der Vorschau die Werte je Aufruf ein. */
function filled(args: readonly string[], values: PerCall['values']): string[] {
  return args.flatMap((arg) => {
    const id = Object.keys(values).find((key) => arg.includes(placeholder(key)))
    const value = id ? values[id] : undefined
    if (!id || typeof value !== 'object') return [arg]
    const words = [value.value].flat()
    if (arg === placeholder(id)) return words
    return [arg.replace(JSON.stringify(placeholder(id)), words[0]!).replace(placeholder(id), words.join(','))]
  })
}

describe('Vorschau (cli-aufrufe/08)', () => {
  it('mit eingesetzten Werten gleich dem gestarteten Aufruf', () => {
    const preview = previewCall('claude.chat', overrides, sample)
    const plan = composeCall('claude.chat', overrides, sample) as CallPlan
    if ('reason' in preview) throw new Error(preview.reason)
    expect(filled(preview.args, sample.values)).toEqual(plan.args)
    expect(preview.args).toContain('--safe-mode')
    expect(preview.args).not.toContain('--no-chrome')
    expect(preview.args).toEqual(expect.arrayContaining(['--add-dir', '../docs', '--model', '<model>']))
    expect(preview.args).not.toContain('haiku')
    expect(preview.stdin).toBe('<prompt>')
  })

  it('verbirgt geheime Zusatzvariablen ganz, kürzt Tokens, zeigt Minimaps eigene als fest (Q22)', () => {
    const preview = previewCall('claude.chat', overrides, sample)
    if ('reason' in preview) throw new Error(preview.reason)
    expect(preview.env).toEqual([
      { name: 'HTTPS_PROXY', value: 'http://127.0.0.1:3128', secret: false, fixed: false },
      { name: 'API_KEY', value: '…', secret: true, fixed: false },
      { name: 'MINIMAP_AGENT_TOKEN', value: 'mma_…', secret: true, fixed: true },
      { name: 'MINIMAP_AGENT_DOOR', value: '/tmp/door', secret: false, fixed: true }
    ])
    expect(JSON.stringify(preview)).not.toMatch(/geheim-geheim|abcdefghijkl/)
    expect(preview.inherits).toContain('HTTPS_PROXY')
  })

  it('ohne Beispiel: jeder Wert je Aufruf als Platzhalter, Variablen von Minimap ohne Wert', () => {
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

  it('jeder Weg des Katalogs lässt sich ohne Beispiel zeigen; RPC von Codex nur lesend', () => {
    for (const path of ['codex.chat', 'codex.terminal', 'antigravity.turn', 'claude.background', 'minimap.inbox'])
      expect(previewCall(path, {}), path).toMatchObject({ path })
    expect(previewCall('codex.chat', {})).toMatchObject({ rpc: expect.any(Object) })
    expect(previewCall('claude.unbekannt', {})).toEqual({ reason: 'path-unsupported' })
  })

  it('weist eine Abweichung, die Minimap nicht zulässt, mit ihrem Grund ab', () => {
    expect(previewCall('claude.chat', { extra: ['--permission-mode', 'x'] })).toEqual({ reason: 'flag-locked' })
  })
})
