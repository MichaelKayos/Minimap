/**
 * Die Aufrufe der Wege, die je Aufruf andere Wörter setzen (cli-aufrufe/10, Q19): Proben und Befehle der Sessions
 * zeigen je Aufruf eine eigene, echte Zeile statt der Vereinigung aller Wörter.
 */
import { describe, expect, it } from 'vitest'
import { CLI_CALL_PATHS, cliCallPath } from '@src/shared/cli-calls/catalog'
import { composeCall } from '@src/shared/cli-calls/compose'
import { previewCall, previewCalls } from '@src/shared/cli-calls/preview'
import { CLAUDE_AUTH_STATUS } from '@src/shared/cli-calls/claude-runs'
import { agyProbeValues } from '@src/shared/cli-calls/antigravity'
import { codexProbeValues } from '@src/shared/cli-calls/codex'
import type { CallValues } from '@src/shared/cli-calls/types'

const argsOf = (path: string, call: string) => {
  const calls = previewCalls(path, {})
  return calls?.find((item) => item.call === call)?.preview.args
}

const callsOf = (id: string) => {
  const calls = cliCallPath(id)?.calls
  return typeof calls === 'object' ? calls : []
}

const planArgs = (path: string, values: CallValues) => {
  const plan = composeCall(path, {}, { values })
  return 'reason' in plan ? plan.reason : plan.args
}

describe('Aufrufe je Weg in der Vorschau (Q19)', () => {
  it('nennt für jeden Weg mit festen Aufrufen genau die Wörter, die der Start nimmt', () => {
    const lists = CLI_CALL_PATHS.flatMap(({ id, calls }) => (calls === 'single' ? [] : [[id, calls] as const]))
    const known = ['claude.sessions', 'claude.probe', 'codex.probe', 'antigravity.probe']
    expect(lists.map(([id]) => id)).toEqual(expect.arrayContaining(known))
    for (const [path, calls] of lists) {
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
    expect(callsOf('antigravity.probe').map((item) => item.values)).toContainEqual(agyProbeValues('auth'))
    expect(callsOf('codex.probe').map((item) => item.call)).toEqual(['version', 'schema', 'chat-help', 'terminal-help'])
  })

  it('nimmt die Abweichungen des Wegs und gibt sonst nichts', () => {
    const safe = previewCalls('claude.probe', { entries: { 'safe-mode': 'present' } })
    expect(safe?.every((item) => item.preview.args.includes('--safe-mode'))).toBe(true)
    expect(previewCalls('claude.chat', {})).toBeUndefined()
  })
})
