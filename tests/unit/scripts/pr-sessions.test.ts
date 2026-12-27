// Signale aus den Sitzungen, Commits und CI-Läufen eines Pull Requests für `pr-retro` (`npm run pr:sitzungen`).
// Die Sitzung im Fixture ist erfunden; echte Transkripte gehören nie ins Repository.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  belongsToPr,
  findPrRecord,
  joinedSubagents,
  needlesOf,
  parseArgs,
  projectDirs,
  prRefOf,
  prWorktrees,
  reviewCounts,
  subagentType,
  branchOfPr,
  commandKey,
  encodeProjectDir,
  formatReport,
  humanText,
  isCorrection,
  parseLines,
  searchFrom,
  commitRange,
  summarizeCommits,
  summarizeRuns,
  summarizeSession,
  totalsOf
} from '../../../scripts/lib/pr-sessions.mjs'

const pr = { head: 'feature/kopf', number: 7 }
const fixture = readFileSync(join(import.meta.dirname, '../../../fixtures/pr-sessions/sitzung.jsonl'), 'utf8')

describe('encodeProjectDir', () => {
  it('ersetzt jedes Zeichen außer Buchstaben und Ziffern durch einen Strich', () => {
    expect(encodeProjectDir('C:\\repo\\.claude\\worktrees\\pr-7-teil')).toBe('C--repo--claude-worktrees-pr-7-teil')
    expect(encodeProjectDir('/home/dev/code/shop/')).toBe('-home-dev-code-shop')
  })
})

describe('parseLines', () => {
  it('zählt unlesbare Zeilen und nimmt eine doppelte uuid nur einmal', () => {
    const { lines, bad } = parseLines(fixture)
    expect(bad).toBe(1)
    expect(lines).toHaveLength(21)
  })
})

describe('branchOfPr', () => {
  it('erkennt den Kopf-Branch, Teil-Branches und ausdrücklich genannte', () => {
    expect(branchOfPr('feature/kopf', pr)).toBe(true)
    expect(branchOfPr('pr-7/teil', pr)).toBe(true)
    expect(branchOfPr('pr-70/teil', pr)).toBe(false)
    expect(branchOfPr('schreiber', { ...pr, also: ['schreiber'] })).toBe(true)
    expect(branchOfPr('', pr)).toBe(false)
  })
})

describe('humanText', () => {
  it('nimmt nur Nachrichten eines Menschen, ohne die Einschübe des Harness', () => {
    const { lines } = parseLines(fixture)
    const texts = lines.map(humanText).filter((text) => text !== undefined)
    expect(texts).toEqual(['Alte Arbeit', 'Bitte bauen', 'nein, nicht so', 'danke'])
  })

  it('erkennt ältere Zeilen ohne origin an ihrem Text', () => {
    expect(humanText({ type: 'user', message: { content: 'mach weiter' } })).toBe('mach weiter')
    expect(humanText({ type: 'user', message: { content: '<command-name>/clear</command-name>' } })).toBeUndefined()
    expect(humanText({ type: 'user', message: { content: '[Request interrupted by user]' } })).toBeUndefined()
    expect(humanText({ type: 'user', isSidechain: true, message: { content: 'Auftrag' } })).toBeUndefined()
  })
})

describe('isCorrection', () => {
  it('erkennt typische Anfänge und Wendungen einer Korrektur', () => {
    expect(isCorrection('nein, nicht so')).toBe(true)
    expect(isCorrection('Actually use the other branch')).toBe(true)
    expect(isCorrection('wie ich sagte: hab doch gesagt, ohne Push')).toBe(true)
    expect(isCorrection('danke, weiter so')).toBe(false)
  })
})

describe('commandKey', () => {
  it('behält Programm und Unterbefehl, nie Argumente', () => {
    expect(commandKey('cd C:/repo && npm run check:fast -- --geheim 2>&1 | tail -5')).toBe('npm run check:fast')
    expect(commandKey('gh pr checks 276 --watch')).toBe('gh pr checks')
    expect(commandKey('git -C /home/dev/x status')).toBe('git')
    expect(commandKey('git push origin feature/x')).toBe('git push')
    expect(commandKey('node C:/Users/dev/scripts/pr-record.mjs --sync')).toBe('node pr-record.mjs')
    expect(commandKey('FOO=1 npx vitest run tests/x.test.ts')).toBe('npx vitest')
    expect(commandKey('$env:CI = "1"; npm test')).toBe('npm test')
    expect(commandKey('"C:/Program Files/x.exe" --flag')).toBe('x')
    expect(commandKey('echo geheim')).toBe('echo')
    expect(commandKey('grep -rn suchwort src')).toBe('grep')
    expect(commandKey('mkdir neuer-ordner')).toBe('mkdir')
    expect(commandKey('&& ||')).toBe('?')
  })
})

describe('summarizeSession', () => {
  it('zählt ab dem Beitritt zum PR die Signale der Sitzung', () => {
    const summary = summarizeSession(parseLines(fixture).lines, pr)
    expect(summary).toMatchObject({
      prLinked: true,
      humanMessages: 3,
      corrections: 1,
      toolCalls: 5,
      toolErrors: 2,
      rejections: 1,
      interruptions: 1,
      compactions: 1,
      slowTools: 1,
      ciChecks: 1,
      ciFailuresSeen: 1,
      idleGaps: 1,
      activeMinutes: 19,
      start: '2026-01-10T08:10:00.000Z',
      otherBranches: [],
      failingCommands: { 'npm run check:fast': 2 },
      errorTimes: ['2026-01-10T08:18:00.000Z', '2026-01-10T08:20:00.000Z'],
      skills: { 'continue-pr': 1 }
    })
    expect(belongsToPr(summary)).toBe(true)
  })

  it('zählt mit wholeSession auch die Arbeit vor dem Beitritt und nennt ihren Branch', () => {
    const summary = summarizeSession(parseLines(fixture).lines, pr, { wholeSession: true })
    expect(summary.humanMessages).toBe(4)
    expect(summary.toolErrors).toBe(3)
    expect(summary.otherBranches).toEqual(['anderer-branch'])
  })

  it('gehört ohne Branch und Verknüpfung nicht zum PR', () => {
    const summary = summarizeSession(parseLines(fixture).lines, { head: 'fremd', number: 99 })
    expect(belongsToPr(summary)).toBe(false)
  })
})

describe('totalsOf', () => {
  it('summiert Sitzungen und Subagenten und nennt Befehle ab zwei Fehlschlägen', () => {
    const summary = summarizeSession(parseLines(fixture).lines, pr)
    const sub = summarizeSession(parseLines(fixture).lines, pr, { wholeSession: true })
    const { totals, repeatedFailures, subagentTypes } = totalsOf([
      { id: 'a', summary, subagents: [{ type: 'general-purpose', summary: sub }] }
    ])
    expect(totals).toMatchObject({ sessions: 1, subagents: 1, toolErrors: 5, humanMessages: 7, mixedSessions: 0 })
    expect(repeatedFailures).toEqual({ 'npm run check:fast': 5 })
    expect(subagentTypes).toEqual({ 'general-purpose': 1 })
  })
})

describe('commitRange', () => {
  it('nimmt vor dem Merge die Basis und danach den Stand unmittelbar davor', () => {
    const pr = { base: 'main', head: 'feature/x' }
    expect(commitRange(pr)).toBe('origin/main..feature/x')
    expect(commitRange({ ...pr, remote: { headRefOid: 'kopf', mergeCommit: null } })).toBe('origin/main..feature/x')
    expect(commitRange({ ...pr, remote: { headRefOid: 'kopf', mergeCommit: { oid: 'merge' } } })).toBe('merge^1..kopf')
  })
})

describe('summarizeCommits', () => {
  it('zählt Merges von main und Teilen, Reverts und Nachbesserungen samt Fix-Teilen', () => {
    const log = [
      ['a', 'p1 p2', '2026-01-11T10:00:00+01:00', "Merge branch 'pr-7/teil' into feature/kopf"],
      ['b', 'p1 p2', '2026-01-11T09:00:00+01:00', "Merge remote-tracking branch 'origin/main' into feature/kopf"],
      ['f', 'p1 p2', '2026-01-11T08:00:00+01:00', "Merge branch 'pr-7/fix-pfad' into feature/kopf"],
      ['c', 'p1', '2026-01-10T12:00:00+01:00', 'Revert "werkzeug: neu"'],
      ['d', 'p1', '2026-01-10T11:00:00+01:00', 'werkzeug: korrigiert den Pfad'],
      ['e', 'p1', '2026-01-10T10:00:00+01:00', 'werkzeug: neu']
    ]
      .map((fields) => fields.join('\x1f'))
      .join('\n')
    expect(summarizeCommits(log, 7)).toEqual({
      commits: 6,
      merges: 3,
      mainMerges: 1,
      partMerges: 2,
      reverts: 1,
      fixups: 2,
      first: '2026-01-10T10:00:00+01:00',
      last: '2026-01-11T10:00:00+01:00'
    })
  })
})

describe('summarizeRuns', () => {
  it('zählt Läufe nach Ergebnis und rote je Workflow', () => {
    const runs = [
      { conclusion: 'failure', workflowName: 'Prüfungen' },
      { conclusion: 'success', workflowName: 'Prüfungen' },
      { conclusion: '', status: 'in_progress', workflowName: 'Prüfungen' },
      'kaputt'
    ]
    expect(summarizeRuns(runs)).toEqual({
      runs: 3,
      byConclusion: { failure: 1, success: 1, in_progress: 1 },
      failedByWorkflow: { Prüfungen: 1 }
    })
    expect(summarizeRuns(undefined).runs).toBe(0)
  })
})

describe('searchFrom', () => {
  it('beginnt zwei Tage vor dem frühesten Datum', () => {
    expect(searchFrom(['2026-01-10T00:00:00Z', null, '2026-01-12T00:00:00Z'])).toBe(Date.parse('2026-01-08T00:00:00Z'))
    expect(searchFrom([null])).toBeUndefined()
  })
})

describe('formatReport', () => {
  it('enthält Zählungen und Kennungen, aber keinen Text aus den Nachrichten oder Befehlen', () => {
    const summary = summarizeSession(parseLines(fixture).lines, pr)
    const text = formatReport({
      pr,
      sessions: [{ id: 'aaaaaaaa', file: 'ordner/aaaaaaaa.jsonl', summary, subagents: [] }],
      scanned: { dirs: 1, files: 1, badLines: 1 }
    })
    expect(text).toContain('npm run check:fast 2')
    expect(text).toContain('aaaaaaaa')
    for (const secret of ['Bitte bauen', 'nicht so', 'geheim', 'C:/repo', 'Exit code'])
      expect(text).not.toContain(secret)
  })
})

describe('parseArgs', () => {
  it('liest Ziel, Branches, Zeitpunkt und Schalter', () => {
    expect(parseArgs(['--also', 'schreiber', '276', '--since', '2026-01-10T00:00:00Z', '--all', '--no-gh'])).toEqual({
      target: '276',
      also: ['schreiber'],
      projects: undefined,
      since: Date.parse('2026-01-10T00:00:00Z'),
      all: true,
      json: false,
      gh: false
    })
  })
})

describe('findPrRecord und prRefOf', () => {
  const records = [
    null,
    {
      branch: 'feature/kopf',
      base: 'main',
      github: { number: 7 },
      created_at: '2026-01-09',
      worktree: '.claude/worktrees/kopf'
    }
  ]

  it('findet den Datensatz über Nummer oder Branch', () => {
    expect(findPrRecord(records, '#7')).toBe(records[1])
    expect(findPrRecord(records, 'feature/kopf')).toBe(records[1])
    expect(findPrRecord(records, '8')).toBeUndefined()
  })

  it('nimmt GitHub vor dem Datensatz und das Ziel als Branch zuletzt', () => {
    const remote = { number: 7, headRefName: 'feature/neu', baseRefName: 'release', createdAt: '2026-01-08' }
    expect(prRefOf({ target: '7', record: records[1], remote })).toMatchObject({
      head: 'feature/neu',
      number: 7,
      base: 'release',
      createdAt: '2026-01-08',
      worktree: '.claude/worktrees/kopf'
    })
    expect(prRefOf({ target: '7', record: records[1] })).toMatchObject({ head: 'feature/kopf', base: 'main' })
    expect(prRefOf({ target: 'feature/x' })).toMatchObject({ head: 'feature/x', number: undefined, base: 'main' })
    expect(prRefOf({ target: '9' }).head).toBeUndefined()
  })
})

describe('prWorktrees und projectDirs', () => {
  it('nimmt die Worktrees der Branches des PRs', () => {
    const porcelain = [
      'worktree C:/repo\nHEAD a\nbranch refs/heads/main',
      'worktree C:/repo/.claude/worktrees/kopf\nHEAD b\nbranch refs/heads/feature/kopf',
      'worktree C:/repo/.claude/worktrees/pr-7-teil\nHEAD c\nbranch refs/heads/pr-7/teil',
      'worktree C:/repo/.claude/worktrees/los\nHEAD d\ndetached'
    ].join('\n\n')
    expect(prWorktrees(porcelain, pr)).toEqual([
      'C:/repo/.claude/worktrees/kopf',
      'C:/repo/.claude/worktrees/pr-7-teil'
    ])
  })

  it('wählt Hauptcheckout, Worktrees, entfernte Teil-Worktrees und mit all jeden Ordner des Repositorys', () => {
    const names = [
      'C--repo',
      'C--repo--claude-worktrees-kopf',
      'C--repo--claude-worktrees-pr-7-alt',
      'C--repo--claude-worktrees-x',
      'C--anderes'
    ]
    const scope = { prefix: 'C--repo', wanted: ['C--repo', 'C--repo--claude-worktrees-kopf'], number: 7 }
    expect(projectDirs(names, scope)).toEqual([
      'C--repo',
      'C--repo--claude-worktrees-kopf',
      'C--repo--claude-worktrees-pr-7-alt'
    ])
    expect(projectDirs(names, { ...scope, all: true })).toHaveLength(4)
  })
})

describe('needlesOf', () => {
  it('sucht Kopf-, Teil- und genannte Branches und die Verknüpfung', () => {
    expect(needlesOf({ ...pr, also: ['schreiber'] })).toEqual([
      '"gitBranch":"feature/kopf"',
      '"gitBranch":"schreiber"',
      '"gitBranch":"pr-7/',
      '"prNumber":7'
    ])
    expect(needlesOf({ head: 'x' })).toEqual(['"gitBranch":"x"'])
  })
})

describe('joinedSubagents und subagentType', () => {
  it('lässt Subagenten weg, die vor dem Beitritt endeten', () => {
    const subs = [
      { summary: { end: '2026-01-10T07:00:00Z' } },
      { summary: { end: '2026-01-10T09:00:00Z' } },
      { summary: { end: null } }
    ]
    expect(joinedSubagents({ start: '2026-01-10T08:00:00Z' }, subs)).toEqual(subs.slice(1))
    expect(joinedSubagents({ start: null }, subs)).toEqual(subs)
  })

  it('liest den Typ aus der Meta-Datei', () => {
    expect(subagentType({ agentType: 'Explore' })).toBe('Explore')
    expect(subagentType(undefined)).toBe('?')
  })
})

describe('reviewCounts', () => {
  it('zählt Reviews, Kommentare und Zeilenkommentare', () => {
    expect(reviewCounts({ reviews: [{}], comments: [{}, {}] }, '11\n12\n')).toEqual({
      reviews: 1,
      comments: 2,
      reviewComments: 2
    })
    expect(reviewCounts(undefined, '')).toEqual({ reviews: 0, comments: 0, reviewComments: 0 })
  })
})
