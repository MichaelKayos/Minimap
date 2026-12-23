/**
 * Die Aufrufe der Wege, die je Aufruf andere Wörter setzen (cli-aufrufe/10, Q19): Proben und Befehle der Sessions
 * zeigen je Aufruf eine eigene, echte Zeile statt der Vereinigung aller Wörter.
 */
import { describe, expect, it } from 'vitest'
import { composeCall } from '@src/shared/cli-calls/compose'
import { PATH_CALLS } from '@src/shared/cli-calls/path-calls'
import { previewCall, previewCalls } from '@src/shared/cli-calls/preview'
import { CLAUDE_AUTH_STATUS } from '@src/shared/cli-calls/claude-runs'
import { agyProbeValues } from '@src/shared/cli-calls/antigravity'
import { codexProbeValues } from '@src/shared/cli-calls/codex'
import type { CallValues } from '@src/shared/cli-calls/types'

const argsOf = (path: string, call: string) => {
  const calls = previewCalls(path, {})
  return calls?.find((item) => item.call === call)?.preview.args
}

const planArgs = (path: string, values: CallValues) => {
  const plan = composeCall(path, {}, { values })
  return 'reason' in plan ? plan.reason : plan.args
}

describe('Aufrufe je Weg in der Vorschau (Q19)', () => {
  it('nennt für jeden Weg mit festen Aufrufen genau die Wörter, die der Start nimmt', () => {
    for (const [path, calls] of Object.entries(PATH_CALLS)) {
      const shown = previewCalls(path, {})
      expect(shown?.map((item) => item.call)).toEqual(calls.map((item) => item.call))
      for (const { call, values } of calls) {
        const plan = composeCall(path, {}, { values })
        if ('reason' in plan) throw new Error(`${path} ${call}: ${plan.reason}`)
        expect(shown?.find((item) => item.call === call)?.preview.args, `${path} ${call}`).toEqual(plan.args)
      }
    }
  })

  it('zeigt eine Probe wörtlich statt der Vereinigung mit Platzhaltern', () => {
    expect(argsOf('antigravity.probe', 'version')).toEqual(['--version'])
    expect(argsOf('claude.probe', 'auth')).toEqual(planArgs('claude.probe', CLAUDE_AUTH_STATUS))
    expect(argsOf('claude.probe', 'auth')).toEqual(expect.arrayContaining(['auth', 'status', '--json']))
    expect(argsOf('codex.probe', 'chat-help')).toEqual(planArgs('codex.probe', codexProbeValues('chat-help')))
    const union = previewCall('antigravity.probe', {})
    if ('reason' in union) throw new Error(union.reason)
    expect(union.args).not.toEqual(argsOf('antigravity.probe', 'version'))
  })

  it('setzt Werte, die erst der Aufruf kennt, als Platzhalter', () => {
    expect(argsOf('claude.sessions', 'attach')).toEqual(expect.arrayContaining(['attach', '<attach>']))
    expect(argsOf('codex.probe', 'schema')).toEqual(expect.arrayContaining(['--out', '<out>']))
  })

  it('kennt alle Proben von agy und Codex', () => {
    expect(PATH_CALLS['antigravity.probe']?.map((item) => item.values)).toContainEqual(agyProbeValues('auth'))
    expect(PATH_CALLS['codex.probe']?.map((item) => item.call)).toEqual([
      'version',
      'schema',
      'chat-help',
      'terminal-help'
    ])
  })

  it('nimmt die Abweichungen des Wegs und gibt sonst nichts', () => {
    const safe = previewCalls('claude.probe', { entries: { 'safe-mode': 'present' } })
    expect(safe?.every((item) => item.preview.args.includes('--safe-mode'))).toBe(true)
    expect(previewCalls('claude.chat', {})).toBeUndefined()
  })
})
