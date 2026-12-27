import { it, expect } from 'vitest'
import { parse } from 'valibot'
import { nativeEvent } from '@src/shared/sessions/native-session'
import { nativeTurn, summary, terminalTurns } from '@src/shared/harness/turns'
import { maskText } from '@src/shared/util/mask-secrets'
it('führt Werkzeugstände zusammen, trennt Freigaben und lässt Überlegungen weg', () => {
  const session = 'b26ed63f-8ae6-4daa-9320-9e234eacb754'
  const tool = { action: 'command', actionId: 'tool', target: 'git status', provenance: 'provider' }
  const events = [
    { kind: 'started', config: { cwd: '/tmp', profile: 'approval', model: 'demo', effort: null } },
    { kind: 'requested', request: { actionId: 'tool', requestId: 'ask', kind: 'command', subject: 'git status' } },
    { kind: 'resolved', actionId: 'tool', requestId: 'ask', decision: 'approve' },
    { kind: 'tool', tool: { ...tool, status: 'running' } },
    { kind: 'tool', tool: { ...tool, status: 'completed', output: { text: 'token=hidden', truncated: true } } },
    { kind: 'steered', text: 'Mehr' },
    { kind: 'text-delta', text: 'Bearer ' },
    { kind: 'text-delta', text: 'hidden' },
    { kind: 'reasoning', text: 'hidden', observedAt: 27 },
    { kind: 'usage', inputTokens: 15, outputTokens: 20, costUSD: 0.004 },
    { kind: 'completed' }
  ].map((e, i) => parse(nativeEvent, { ...e, runId: 'demo', sequence: i + 1, sessionId: session }))
  const info = { key: 'a', at: 1, ordinal: 1, session, provider: 'demo', ...summary(events, true) }
  const result = nativeTurn(info, 'password=hidden', ['file'], events, { 2: 10, 3: 20, 4: 21, 5: 26, 11: 30 })
  expect(result).toMatchObject({
    tools: 1,
    status: 'completed',
    inputTokens: 15,
    outputTokens: 20,
    truncated: true,
    endedAt: 30,
    costUSD: 0.004,
    steps: [
      { state: 'approve', duration: 10 },
      { state: 'completed', at: 21, duration: 5, action: 'command' },
      { output: 'Mehr' }
    ]
  })
  expect(JSON.stringify(result)).not.toContain('hidden')
  expect(summary([], true).status).toBe('active')
  expect(maskText('github_pat_0123456789')).toBe('•••')
})
it('ordnet Terminalantworten bis zur nächsten Eingabe zu und begrenzt den Verlauf', () => {
  const list = terminalTurns('s', 'p', [
    { kind: 'message', role: 'assistant', text: 'vorher' },
    ...Array.from({ length: 101 }, (_, i) => ({ kind: 'message' as const, role: 'user' as const, text: String(i) })),
    { kind: 'tool', name: 'Review', subagent: true },
    { kind: 'message', role: 'assistant', text: 'A' },
    { kind: 'message', role: 'assistant', text: 'B' }
  ])
  expect(list).toHaveLength(100)
  expect(list[0]).toMatchObject({ ordinal: 101, prompt: '100', output: 'A\n\nB', steps: [{ kind: 'subagent' }] })
})
it('nimmt das Ziel eines Werkzeugs nicht in die Schritte eines Terminals auf (remote-control/05)', () => {
  const [turn] = terminalTurns('s', 'claude', [
    { kind: 'message', role: 'user', text: 'Los' },
    { kind: 'tool', name: 'Bash', subagent: false, target: 'npm test' }
  ])
  expect(turn!.steps).toEqual([{ kind: 'tool', name: 'Bash', state: 'unknown', output: '' }])
})
