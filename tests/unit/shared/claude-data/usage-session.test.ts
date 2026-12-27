import { describe, expect, it } from 'vitest'
import lines from '@fixtures/claude-data/usage.json'
import { sessionIdFrom, type SessionId } from '@src/shared/brands'
import { emptyFileUsage, takeUsageLines, type FileUsage } from '@src/shared/claude-data/usage-file'
import {
  belongsTo,
  environmentUsage,
  projectFolderName,
  sessionUsage,
  type FileRead,
  type SessionRead,
  type UsageScope,
  type UsageState
} from '@src/shared/claude-data/usage-session'
import { dayReader, totalsBy, UNKNOWN } from '@src/shared/claude-data/usage-sums'

type Name = keyof typeof lines
const ORIGIN = sessionIdFrom('00000000-0000-4000-8000-000000000001')!
const FORK = sessionIdFrom('00000000-0000-4000-8000-000000000002')!
const WORKTREE = sessionIdFrom('00000000-0000-4000-8000-000000000003')!

const scope: UsageScope = {
  environment: '/work/demo',
  worktrees: ['/elsewhere/demo-x'],
  platform: 'posix',
  timeZone: 'Europe/Berlin'
}

/** Liest die Dateien nacheinander mit gemeinsamer Doppelungsprüfung, wie der Leser. */
function fileReader() {
  const seen = new Map<string, string>()
  return (path: string, ...names: Name[]): FileRead => {
    const usage: FileUsage = emptyFileUsage()
    const text = names.map((name) => JSON.stringify(lines[name]) + '\n').join('')
    takeUsageLines(usage, text, { seen, file: path, dayOf: dayReader(scope.timeZone) })
    const mark = { path, identity: '1:1', size: text.length, offset: text.length, head: '', headBytes: 0 }
    return { mark, usage }
  }
}

/** Liest Zeilen als eine Datei, mit eigener Doppelungsprüfung. */
function rawReader(path: string, entries: unknown[]): FileRead {
  const usage: FileUsage = emptyFileUsage()
  const text = entries.map((entry) => JSON.stringify(entry) + '\n').join('')
  takeUsageLines(usage, text, { seen: new Map(), file: path, dayOf: dayReader(scope.timeZone) })
  return { mark: { path, identity: '1:1', size: text.length, offset: text.length, head: '', headBytes: 0 }, usage }
}

const session = (sessionId: SessionId, main?: FileRead, subagents: Record<string, FileRead> = {}): SessionRead => ({
  sessionId,
  ...(main ? { main } : {}),
  subagents,
  missing: false
})

const stateOf = (...reads: SessionRead[]): UsageState => ({
  sessions: Object.fromEntries(reads.map((read) => [read.sessionId, read]))
})

const ORIGIN_LINES: Name[] = ['user', 'thinking', 'toolUse', 'nextDay', 'route', 'costState']

describe('Verbrauch je Session', () => {
  it('addiert die Subagenten zur Session und hält sie einzeln abrufbar', () => {
    const file = fileReader()
    const read = session(ORIGIN, file('/p/a/x.jsonl', ...ORIGIN_LINES), {
      a1b2c3: file('/p/a/x/subagents/agent-a1b2c3.jsonl', 'subagent')
    })
    const usage = sessionUsage(stateOf(read), read, scope)
    expect(Object.keys(totalsBy(usage.buckets, (bucket) => bucket.model))).toEqual([
      'claude-opus-5-5',
      'claude-sonnet-5-5'
    ])
    expect(totalsBy(usage.subagents['a1b2c3']!, () => 'alle')['alle']).toMatchObject({ output: 200, answers: 1 })
    expect(Object.keys(totalsBy(usage.own, (bucket) => bucket.model))).toEqual(['claude-opus-5-5'])
  })

  it('nimmt Beginn, Ende, gemeldete Kosten, Laufzeit, Modellzeit und Provider aus dem Transkript', () => {
    const read = session(ORIGIN, fileReader()('/p/a/x.jsonl', ...ORIGIN_LINES))
    expect(sessionUsage(stateOf(read), read, scope)).toMatchObject({
      startedAt: '2026-12-18T22:30:00.000Z',
      endedAt: '2026-12-18T23:30:00.000Z',
      reported: { kind: 'own', cost: { totalCostUSD: 1.5 } },
      runtime: { ms: 600000, source: 'reported' },
      // Die Modellzeit darf größer sein als die Laufzeit.
      modelTime: 900000,
      route: { provider: 'anthropic', credential: 'login' }
    })
  })

  it('gleicht die Summe der Antworten nicht an die gemeldeten Kosten an', () => {
    const read = session(ORIGIN, fileReader()('/p/a/x.jsonl', ...ORIGIN_LINES))
    const usage = sessionUsage(stateOf(read), read, scope)
    // `cost-state` meldet 999 Ausgabe-Tokens für Opus und Haiku-Kosten, die in keiner Antwort stehen.
    expect(totalsBy(usage.buckets, (bucket) => bucket.model)).toMatchObject({ 'claude-opus-5-5': { output: 420 } })
    expect(Object.keys(totalsBy(usage.buckets, (bucket) => bucket.model))).not.toContain('claude-haiku-5-5')
    expect(usage.reported).toMatchObject({ cost: { byModel: { 'claude-haiku-5-5': 0.3 } } })
  })

  it('lässt ohne `cost-state` die gemeldeten Kosten leer und nimmt die Laufzeit aus den Zeitstempeln', () => {
    const read = session(ORIGIN, fileReader()('/p/a/x.jsonl', 'user', 'thinking'))
    const usage = sessionUsage(stateOf(read), read, scope)
    expect(usage.reported).toEqual({ kind: 'missing' })
    expect(usage.runtime).toEqual({ ms: 29 * 60_000, source: 'timestamps' })
    expect(usage).not.toHaveProperty('modelTime')
    expect(usage.route).toEqual({ provider: UNKNOWN, credential: UNKNOWN })
  })

  it('zieht bei einer Abzweigung die gemeldeten Kosten des Ursprungs ab', () => {
    const file = fileReader()
    const origin = session(ORIGIN, file('/p/a/o.jsonl', ...ORIGIN_LINES))
    const fork = session(FORK, file('/p/a/f.jsonl', 'forkStart', 'forkCopy', 'forkOwn', 'forkCostState'))
    const usage = sessionUsage(stateOf(origin, fork), fork, scope)
    expect(usage.forkOf).toBe(ORIGIN)
    expect(usage.reported.kind).toBe('without-origin')
    const cost = usage.reported.kind === 'without-origin' ? usage.reported.cost : undefined
    expect(cost?.totalCostUSD).toBeCloseTo(0.25)
    expect(Object.keys(cost?.byModel ?? {})).toEqual(['claude-opus-5-5'])
    expect(cost).toMatchObject({ totalDuration: 60000, totalAPIDuration: 50000 })
    expect(Object.keys(totalsBy(usage.buckets, (bucket) => bucket.day))).toEqual(['2026-12-19'])
    expect(totalsBy(usage.buckets, () => 'alle')['alle']).toMatchObject({ answers: 1, output: 7 })
  })

  it('zieht den Stand des Ursprungs ab, als die Abzweigung entstand, nicht seinen letzten', () => {
    // Ursprung: 1,50 $ bis zur letzten kopierten Antwort, danach weiter bis 3,00 $. Abzweigung: 1,75 $.
    const later = {
      ...lines.nextDay,
      timestamp: '2026-12-19T12:00:00.000Z',
      message: { ...lines.nextDay.message, id: 'msg_spaeter' }
    }
    const laterState = { ...lines.costState, totalCostUSD: 3, modelUsage: { 'claude-opus-5-5': { costUSD: 2.7 } } }
    const origin = session(
      ORIGIN,
      rawReader('/p/a/o.jsonl', [...ORIGIN_LINES.map((name) => lines[name]), later, laterState])
    )
    const fork = session(
      FORK,
      rawReader('/p/a/f.jsonl', [lines.forkStart, lines.forkCopy, lines.forkOwn, lines.forkCostState])
    )
    const reported = sessionUsage(stateOf(origin, fork), fork, scope).reported
    expect(reported.kind).toBe('without-origin')
    expect(reported.kind === 'missing' ? undefined : reported.cost.totalCostUSD).toBeCloseTo(0.25)
  })

  it('kennzeichnet „enthält Ursprung“, wenn der Ursprung bei der Abzweigung noch keine `cost-state` hatte', () => {
    const later = {
      ...lines.nextDay,
      timestamp: '2026-12-19T12:00:00.000Z',
      message: { ...lines.nextDay.message, id: 'msg_spaeter' }
    }
    const originLines = [lines.user, lines.thinking, lines.nextDay, later, lines.costState]
    const origin = session(ORIGIN, rawReader('/p/a/o.jsonl', originLines))
    const fork = session(
      FORK,
      rawReader('/p/a/f.jsonl', [lines.forkStart, lines.forkCopy, lines.forkOwn, lines.forkCostState])
    )
    expect(sessionUsage(stateOf(origin, fork), fork, scope).reported).toMatchObject({ kind: 'includes-origin' })
  })

  it('kennzeichnet die Kosten einer Abzweigung mit unbekanntem Ursprung als „enthält Ursprung“', () => {
    const fork = session(FORK, fileReader()('/p/a/f.jsonl', 'forkStart', 'forkOwn', 'forkCostState'))
    expect(sessionUsage(stateOf(fork), fork, scope).reported).toMatchObject({
      kind: 'includes-origin',
      origin: ORIGIN,
      cost: { totalCostUSD: 1.75 }
    })
  })
})

describe('Sessions der Umgebung', () => {
  it('rechnet Sessions aus Worktrees über `cwd` und `originalCwd` dem Ordner zu', () => {
    const file = fileReader()
    const inWorktree = session(WORKTREE, file('/p/w/w.jsonl', 'worktreeAnswer'))
    expect(belongsTo(inWorktree, scope)).toBe(true)
    // Der Worktree ist gelöscht und unbekannt: `originalCwd` reicht.
    const gone = session(WORKTREE, file('/p/w/w.jsonl', 'worktreeState', 'worktreeAnswer'))
    expect(belongsTo(gone, { ...scope, worktrees: [] })).toBe(true)
    expect(belongsTo(inWorktree, { ...scope, worktrees: [] })).toBe(false)
  })

  it('nimmt ohne Arbeitsordner den Projektordner, und liefert nur die Sessions der Umgebung', () => {
    const file = fileReader()
    const bare = session(FORK, file(`/claude/projects/${projectFolderName('/work/demo')}/f.jsonl`, 'route'))
    const foreign = session(ORIGIN, file('/claude/projects/-other/o.jsonl', 'route'))
    expect(projectFolderName('/work/demo.x_1')).toBe('-work-demo-x-1')
    expect(environmentUsage(stateOf(bare, foreign), scope).map((usage) => usage.sessionId)).toEqual([FORK])
  })

  it('vergleicht den Projektordner unter Windows ohne Groß und klein, unter Linux genau', () => {
    const file = fileReader()
    const other = session(FORK, file(`/claude/projects/${projectFolderName('C:\\Work\\Demo')}/f.jsonl`, 'route'))
    const lower = { ...scope, environment: 'c:\\work\\demo', worktrees: [] }
    expect(belongsTo(other, { ...lower, platform: 'win32' })).toBe(true)
    expect(belongsTo(other, { ...lower, platform: 'posix' })).toBe(false)
  })
})
