import { describe, expect, it } from 'vitest'
import type { NativeEvent } from '@src/shared/sessions/native-session'
import { commandOutcome, factual, isTestCommand, nativeFacts } from '@src/shared/work-contexts/native-facts'

type Tool = Extract<NativeEvent, { kind: 'tool' }>['tool']
const tool = (overrides: Partial<Record<keyof Tool, unknown>>): NativeEvent =>
  ({
    kind: 'tool',
    sessionId: 's1',
    runId: 'r1',
    sequence: 3,
    tool: { actionId: 'a1', action: 'command', status: 'completed', provenance: 'observed', ...overrides }
  }) as NativeEvent

describe('Fakten aus nativen Ereignissen (Ticket 62)', () => {
  it.each([
    ['npm test', true],
    ['npm run test:unit', true],
    ['npx vitest run tests/a.test.ts', true],
    ['cd app && pnpm test', true],
    ['pytest -q', true],
    ['go test ./...', true],
    ['cargo test', true],
    ['npm run build', false],
    ['echo test', false],
    ['git commit -m test', false]
  ])('erkennt %s als Test: %s', (command, expected) => {
    expect(isTestCommand(command)).toBe(expected)
  })

  it('nimmt das Ergebnis nur aus dem Exit-Code', () => {
    expect(commandOutcome({ status: 'completed', exitCode: 0 })).toBe('passed')
    expect(commandOutcome({ status: 'failed', exitCode: 1 })).toBe('failed')
    expect(commandOutcome({ status: 'completed', exitCode: 2 })).toBe('failed')
    expect(commandOutcome({ status: 'completed' })).toBe('unknown')
    expect(commandOutcome({ status: 'failed' })).toBe('unknown')
  })

  it.each(['npx vitest run 2>&1 | tail -40', 'npm test; echo fertig', 'npm test || true', 'npm run lint && npm test'])(
    'erfindet bei zusammengesetztem Befehl %s kein Ergebnis',
    (target) => {
      expect(commandOutcome({ status: 'completed', exitCode: 0, target })).toBe('unknown')
      expect(commandOutcome({ status: 'failed', exitCode: 1, target })).toBe('unknown')
    }
  )

  it('übergeht einen vorgemerkten Merge und zusammengesetzte Commits', () => {
    expect(nativeFacts(tool({ target: 'gh pr merge 12 --auto --squash', exitCode: 0 }), 1)).toEqual([])
    expect(nativeFacts(tool({ target: 'git add . && git commit -m x', exitCode: 0 }), 1)).toEqual([])
  })

  it('macht aus einem Testlauf einen Fakt mit Herkunft und Ergebnis', () => {
    const [fact] = nativeFacts(tool({ target: 'npm test', exitCode: 1, status: 'failed' }), 50)
    expect(fact).toMatchObject({
      kind: 'test',
      outcome: 'failed',
      subject: 'npm test',
      source: 'observed',
      session: 's1',
      runId: 'r1',
      at: 50
    })
  })

  it('erfindet kein Ergebnis ohne Exit-Code', () => {
    expect(nativeFacts(tool({ target: 'npm test', provenance: 'provider' }), 1)[0]).toMatchObject({
      outcome: 'unknown',
      source: 'provider'
    })
  })

  it('erkennt Commit und Merge nur bei Exit-Code 0', () => {
    expect(nativeFacts(tool({ target: 'git commit -m x', exitCode: 0 }), 1)[0]?.kind).toBe('commit')
    expect(nativeFacts(tool({ target: 'gh pr merge 12 --squash', exitCode: 0 }), 1)[0]?.kind).toBe('merge')
    expect(nativeFacts(tool({ target: 'gh pr merge 12', exitCode: 1, status: 'failed' }), 1)).toEqual([])
    expect(nativeFacts(tool({ target: 'git commit -m x' }), 1)).toEqual([])
  })

  it.each([
    'git merge feature/x',
    'git pull',
    'gh pr merge 12 && echo fertig',
    'gh pr merge 12 --squash; gh pr view 12',
    'echo gh pr merge 12',
    'gh pr view 12 --json merged',
    'gh api repos/o/r/pulls/12/merge -X PUT'
  ])('zählt %s nicht als Merge; nur ein einzelnes gh pr merge ohne --auto (62.1)', (target) => {
    expect(nativeFacts(tool({ target, exitCode: 0 }), 1).filter(({ kind }) => kind === 'merge')).toEqual([])
  })

  it('hält ein einzelnes gh pr checks mit Exit-Code 0 als bestandene CI fest (62.1)', () => {
    const [fact] = nativeFacts(tool({ target: 'gh pr checks --watch', exitCode: 0, provenance: 'provider' }), 30)
    expect(fact).toMatchObject({
      kind: 'ci',
      outcome: 'passed',
      subject: 'gh pr checks --watch',
      source: 'provider',
      session: 's1',
      runId: 'r1',
      at: 30
    })
  })

  it.each([
    // 8: Checks ausstehend; 1: fehlgeschlagen oder ein Fehler von gh, nicht unterscheidbar.
    ['gh pr checks', 8, 'completed'],
    ['gh pr checks', 1, 'failed'],
    ['gh pr checks', undefined, 'completed'],
    ['gh pr checks 12', 0, 'completed'],
    ['gh pr checks --json bucket', 0, 'completed'],
    ['gh pr checks; echo fertig', 0, 'completed'],
    ['gh run watch 7', 0, 'completed'],
    ['gh run view 7 --exit-status', 0, 'completed']
  ])('erfindet aus %s mit Exit-Code %s keinen CI-Fakt (62.1)', (target, exitCode, status) => {
    expect(nativeFacts(tool({ target, exitCode, status }), 1).filter(({ kind }) => kind === 'ci')).toEqual([])
  })

  it('übergeht einen vorgeschlagenen CI-Befehl', () => {
    expect(nativeFacts(tool({ target: 'gh pr checks', exitCode: 0, provenance: 'proposal' }), 1)).toEqual([])
  })

  it('macht aus einer geänderten Datei je Lauf einen Fakt', () => {
    const first = nativeFacts(tool({ action: 'file', target: 'src/a.ts', actionId: 'a1' }), 1)
    const again = nativeFacts(tool({ action: 'file', target: 'src/a.ts', actionId: 'a2' }), 2)
    expect(first[0]).toMatchObject({ kind: 'files', subject: 'src/a.ts' })
    expect(first[0]?.key).toBe(again[0]?.key)
  })

  it('übergeht Vorschläge, laufende Werkzeuge, Lesen und Text', () => {
    expect(nativeFacts(tool({ target: 'npm test', provenance: 'proposal', exitCode: 0 }), 1)).toEqual([])
    expect(nativeFacts(tool({ target: 'npm test', status: 'running' }), 1)).toEqual([])
    expect(nativeFacts(tool({ action: 'read', target: 'a.ts' }), 1)).toEqual([])
    const text = {
      kind: 'text-delta',
      sessionId: 's1',
      runId: 'r1',
      sequence: 2,
      text: 'Tests bestanden'
    } as NativeEvent
    expect(nativeFacts(text, 1)).toEqual([])
    expect(factual(text)).toBe(false)
  })

  it('nimmt den Aufgabenabschluss nur aus dem Laufende des Anbieters (62.1)', () => {
    const end = (kind: string) => ({ kind, sessionId: 's1', runId: 'r1', sequence: 9, reason: 'failed' }) as NativeEvent
    expect(nativeFacts(end('failed'), 1)).toEqual([expect.objectContaining({ kind: 'run', outcome: 'failed' })])
    expect(nativeFacts(end('interrupted'), 1)).toEqual([
      expect.objectContaining({ kind: 'run', outcome: 'interrupted' })
    ])
    const answered = { kind: 'text-delta', sessionId: 's1', runId: 'r1', sequence: 2, text: 'Aufgabe erledigt.' }
    const done = tool({ action: 'other', target: 'TodoWrite', exitCode: 0 })
    expect([...nativeFacts(answered as NativeEvent, 1), ...nativeFacts(done, 1)]).toEqual([])
  })

  it('hält das Ende eines Laufs fest', () => {
    const end = { kind: 'completed', sessionId: 's1', runId: 'r1', sequence: 9 } as NativeEvent
    expect(nativeFacts(end, 7)).toEqual([expect.objectContaining({ kind: 'run', outcome: 'completed', at: 7 })])
    expect(factual(end)).toBe(true)
  })
})
