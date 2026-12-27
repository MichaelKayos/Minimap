import { describe, expect, it } from 'vitest'
import transcripts from '@fixtures/claude-data/fork.json'
import { sessionIdFrom, type SessionId } from '@src/shared/brands'
import { emptyFileUsage, takeUsageLines, type FileUsage } from '@src/shared/claude-data/usage-file'
import { sessionUsage, type SessionRead } from '@src/shared/claude-data/usage-session'
import { dayReader, totalsBy } from '@src/shared/claude-data/usage-sums'

const ORIGIN = sessionIdFrom('00000000-0000-4000-8000-0000000000f1') as SessionId
const FORK = sessionIdFrom('00000000-0000-4000-8000-0000000000f2') as SessionId

const jsonl = (lines: readonly unknown[]): string => lines.map((line) => JSON.stringify(line) + '\n').join('')

/** Liest die Stücke nacheinander, wie der Leser: Zurückgehaltenes kommt vor das nächste Stück. */
function read(
  pieces: readonly string[],
  seen = new Map<string, string>(),
  file = 'f'
): { usage: FileUsage; held: string } {
  const usage = emptyFileUsage()
  let held = ''
  for (const piece of pieces) held = takeUsageLines(usage, held + piece, { seen, file, dayOf: dayReader('UTC') })
  return { usage, held }
}

const answersOf = (usage: FileUsage) => totalsBy(usage.buckets, () => 'alle')['alle']?.answers ?? 0

/** Der Ursprung und die Abzweigung mit getrennten Zählungen der `message.id`s, wie zwei Dateien einer Umgebung. */
function both(forkPieces: readonly string[] = [jsonl(transcripts.fork)]) {
  const seen = new Map<string, string>()
  const origin = read([jsonl(transcripts.origin)], seen, 'o').usage
  const fork = read(forkPieces, seen, 'f')
  return { origin, fork: fork.usage, held: fork.held }
}

describe('Kopierte Zeilen einer echten Abzweigung', () => {
  it('zählt beim Ursprung seine Prompts, Turns, Verdichtungen, Werkzeugfehler und Antworten', () => {
    const { origin } = both()
    expect(origin.metrics).toMatchObject({
      prompts: 2,
      turns: 2,
      turnMs: 4000,
      compactions: { manual: 1 },
      failedTools: { Bash: 1 },
      tools: { Bash: 1 }
    })
    expect(answersOf(origin)).toBe(3)
  })

  it('zählt bei der Abzweigung nur ihre eigenen Zeilen, auch kopierte user- und system-Zeilen ohne `requestSessionId`', () => {
    const { fork, held } = both()
    expect(fork.metrics).toMatchObject({
      prompts: 1,
      turns: 1,
      turnMs: 2000,
      compactions: {},
      failedTools: {},
      tools: {},
      pending: {}
    })
    expect(answersOf(fork)).toBe(1)
    expect(fork.copiedUntil).toBe('2026-12-19T09:05:01.000Z')
    expect(held).toBe('')
  })

  it('nimmt Beginn und Laufzeit aus den Zeitstempeln der Abzweigung, nicht aus kopierten Zeilen', () => {
    const withoutCost = transcripts.fork.filter((line) => line.type !== 'cost-state')
    const { origin, fork } = both([jsonl(withoutCost)])
    expect(fork.firstAt).toBe('2026-12-19T10:00:01.000Z')
    const state = { sessions: {} as Record<string, SessionRead> }
    const mark = { path: 'x', identity: '1:1', size: 0, offset: 0, head: '', headBytes: 0 }
    state.sessions[ORIGIN] = { sessionId: ORIGIN, main: { mark, usage: origin }, subagents: {}, missing: false }
    const forkRead: SessionRead = { sessionId: FORK, main: { mark, usage: fork }, subagents: {}, missing: false }
    state.sessions[FORK] = forkRead
    const usage = sessionUsage(state, forkRead, { environment: '/work/demo', worktrees: [], platform: 'posix' })
    expect(usage.startedAt).toBe('2026-12-19T10:00:01.000Z')
    expect(usage.runtime).toEqual({ ms: 1000, source: 'timestamps' })
    expect(usage.metrics.prompts).toBe(1)
  })

  it('hält Zeilen nach der letzten kopierten Antwort zurück, bis klar ist, wem sie gehören', () => {
    const lines = transcripts.fork
    const ownPrompt = lines.findIndex((line) => line.timestamp === '2026-12-19T10:00:01.000Z')
    const { fork, held } = both([jsonl(lines.slice(0, ownPrompt + 1))])
    expect(fork.metrics.prompts).toBe(0)
    expect(fork.firstAt).toBeUndefined()
    expect(held).toBe(jsonl(lines.slice(lines.findLastIndex((line) => 'requestSessionId' in line) + 1, ownPrompt + 1)))
  })

  it('kommt stückweise gelesen an jeder Zeilengrenze zum selben Ergebnis', () => {
    const whole = both().fork
    const lines = transcripts.fork
    for (let cut = 1; cut < lines.length; cut++) {
      const { fork, held } = both([jsonl(lines.slice(0, cut)), jsonl(lines.slice(cut))])
      expect({ cut, metrics: fork.metrics, firstAt: fork.firstAt, answers: answersOf(fork), held }).toEqual({
        cut,
        metrics: whole.metrics,
        firstAt: whole.firstAt,
        answers: 1,
        held: ''
      })
    }
  })

  it('schließt die Kopie auch mit einer `cost-state` ohne eigene Antwort', () => {
    const lines = transcripts.fork
    const ownAnswer = lines.findIndex((line) => line.timestamp === '2026-12-19T10:00:02.000Z')
    const cost = lines.find((line) => line.type === 'cost-state')
    const { fork, held } = both([jsonl([...lines.slice(0, ownAnswer), cost])])
    expect(held).toBe('')
    expect(fork.metrics.prompts).toBe(1)
    expect(fork.cost?.totalCostUSD).toBe(0.6)
  })
})
