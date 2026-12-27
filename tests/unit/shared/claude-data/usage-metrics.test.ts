import { describe, expect, it } from 'vitest'
import lines from '@fixtures/claude-data/metrics.json'
import { emptyFileUsage, takeUsageLines, type FileUsage } from '@src/shared/claude-data/usage-file'
import { emptyMetrics, mcpServerOf, subagentMetaOf, countsTotal } from '@src/shared/claude-data/usage-metrics'
import { dayReader, UNKNOWN } from '@src/shared/claude-data/usage-sums'

type Name = keyof typeof lines
const text = (...names: Name[]): string => names.map((name) => JSON.stringify(lines[name]) + '\n').join('')

function read(...names: Name[]): FileUsage {
  const usage = emptyFileUsage()
  takeUsageLines(usage, text(...names), { seen: new Map(), file: 'a', dayOf: dayReader('UTC') })
  return usage
}

const metricsOf = (...names: Name[]) => read(...names).metrics

describe('Werkzeugaufrufe je Datei', () => {
  it('zählt jeden Aufruf je Werkzeug einmal, auch wenn die Zeile der Antwort sich wiederholt', () => {
    const metrics = metricsOf('editUse', 'editOk', 'mcpUse', 'mcpRepeat', 'mcpOk', 'parallelRead', 'parallelBash')
    expect(metrics.tools).toEqual({ Edit: 1, mcp__minimap__board_read: 1, Read: 1, Bash: 1 })
    expect(countsTotal(metrics.tools)).toBe(4)
  })

  it('erkennt MCP-Werkzeuge am Namen', () => {
    expect(mcpServerOf('mcp__minimap__board_read')).toBe('minimap')
    expect(mcpServerOf('mcp__claude_ai_Docs__read')).toBe('claude_ai_Docs')
    expect(mcpServerOf('Read')).toBeUndefined()
    expect(mcpServerOf('mcp__ohne')).toBeUndefined()
  })

  it('ordnet Fehler über `tool_use_id` ihrem Werkzeug zu, unbekannte als „unbekannt“', () => {
    const metrics = metricsOf(
      'editFailUse',
      'editFailed',
      'parallelRead',
      'parallelBash',
      'bashFailed',
      'readOk',
      'unknownResultFailed'
    )
    expect(metrics.failedTools).toEqual({ Edit: 1, Bash: 1, [UNKNOWN]: 1 })
    expect(metrics.pending).toEqual({})
  })

  it('zählt Skills je Name', () => {
    expect(metricsOf('skillUse', 'skillOk').skills).toEqual({ testing: 1 })
  })

  it('übergeht unvollständige und unbekannte Blöcke', () => {
    expect(metricsOf('oddToolUse').tools).toEqual({})
  })

  it('liest von Eingaben nur Pfad und Skill, nichts sonst', () => {
    const metrics = metricsOf('editUse', 'skillUse', 'mcpUse', 'parallelBash')
    expect(JSON.stringify(metrics)).not.toMatch(/old_string|new_string|command|query|args/)
  })
})

describe('Geänderte Dateien je Datei', () => {
  it('nimmt die Pfade erfolgreicher Änderungen von Edit, Write und NotebookEdit, jeden einmal', () => {
    const metrics = metricsOf(
      'editUse',
      'editOk',
      'editFailUse',
      'editFailed',
      'notebookUse',
      'notebookOk',
      'parallelRead',
      'readOk'
    )
    expect(metrics.changedPaths).toEqual(['/work/demo/src/a.ts', '/work/demo/n.ipynb'])
  })

  it('wartet beim stückweisen Lesen auf das Ergebnis', () => {
    const usage = read('editUse')
    expect(usage.metrics.changedPaths).toEqual([])
    expect(usage.metrics.pending).toEqual({ toolu_m1: { name: 'Edit', path: '/work/demo/src/a.ts' } })
    takeUsageLines(usage, text('editOk'), { seen: new Map(), file: 'a', dayOf: dayReader('UTC') })
    expect(usage.metrics.changedPaths).toEqual(['/work/demo/src/a.ts'])
  })
})

describe('Prompts, Turns und Verdichtungen je Datei', () => {
  it('zählt Eingaben des Nutzers mit Text, auch Befehle mit `/`', () => {
    expect(metricsOf('prompt', 'promptBlocks', 'promptOld', 'slashCommand').prompts).toBe(4)
  })

  it('zählt Werkzeug-Ergebnisse, Meta-Zeilen, Einschübe, Meldungen, Abbrüche und Subagenten nicht als Prompt', () => {
    const metrics = metricsOf(
      'editOk',
      'metaPrompt',
      'compactSummary',
      'peerMessage',
      'taskNotification',
      'localCommand',
      'bashInput',
      'interrupted',
      'sidechainPrompt'
    )
    expect(metrics.prompts).toBe(0)
  })

  it('zählt Turns mit ihrer Dauer und Verdichtungen je Auslöser', () => {
    const metrics = metricsOf(
      'turn',
      'turnLong',
      'turnBroken',
      'compactAuto',
      'compactManual',
      'compactBare',
      'awaySummary'
    )
    expect(metrics).toMatchObject({ turns: 3, turnMs: 42000 })
    expect(metrics.compactions).toEqual({ auto: 1, manual: 1, [UNKNOWN]: 1 })
  })
})

describe('Pull Requests, Worktree und gemeldete Werte je Datei', () => {
  it('merkt jeden Pull Request einmal und übergeht kaputte Zeilen', () => {
    expect(metricsOf('prLink', 'prLink', 'prLinkOther', 'prLinkBroken').prs).toEqual([
      { number: 118, url: 'https://example.invalid/demo/pull/118', repository: 'demo/app' },
      { number: 7, url: 'https://example.invalid/demo/pull/7' }
    ])
  })

  it('merkt einen Worktree mit seinem Pfad, auch nach dem Verlassen', () => {
    expect(metricsOf('worktreeExit').worktree).toBe(false)
    expect(metricsOf('worktreeEnter', 'worktreeExit')).toMatchObject({
      worktree: true,
      worktreePaths: ['/elsewhere/demo-y']
    })
  })

  it('nimmt Zeilen und Zeiten aus der letzten gültigen `cost-state`', () => {
    expect(metricsOf('costState').reported).toEqual({
      linesAdded: 120,
      linesRemoved: 30,
      toolMs: 400,
      apiMsWithoutRetries: 800
    })
    expect(metricsOf('costState', 'costStateBroken').reported).toMatchObject({ linesAdded: 120 })
    expect(metricsOf('costState', 'costStateOld').reported).toEqual({})
    expect(metricsOf('prompt').reported).toBeUndefined()
  })
})

describe('Gemeinsame Regeln für die Kennzahlen', () => {
  it('zählt die kopierten Zeilen einer Abzweigung nicht, auch kopierte Eingaben ohne `requestSessionId`', () => {
    const metrics = metricsOf(
      'forkStart',
      'forkCopiedPrompt',
      'forkCopiedUse',
      'forkCopiedResult',
      'forkUse',
      'forkOk',
      'forkPrompt'
    )
    expect(metrics).toMatchObject({ tools: { Write: 1 }, changedPaths: ['/work/demo/src/f.ts'], prompts: 1 })
  })

  it('übergeht kaputte Zeilen und unbekannte Arten ohne Fehler', () => {
    const usage = emptyFileUsage()
    const noise = ['{kaputt', '[]', '{"type":"etwas-neues","tools":5}', '{"type":"user","message":7}']
    takeUsageLines(usage, noise.join('\n') + '\n', { seen: new Map(), file: 'a', dayOf: dayReader('UTC') })
    expect(usage.metrics).toEqual(emptyMetrics())
  })
})

describe('meta.json eines Subagenten', () => {
  it('liest Typ und Worktree, sonst „unbekannt“', () => {
    expect(subagentMetaOf(lines.metaExplore)).toEqual({ agentType: 'Explore' })
    expect(subagentMetaOf(lines.metaWorktree)).toEqual({
      agentType: 'general-purpose',
      worktreePath: '/elsewhere/demo-agent'
    })
    expect(subagentMetaOf(lines.metaWithoutType)).toEqual({ agentType: UNKNOWN })
    expect(subagentMetaOf('{"agentType":')).toBeUndefined()
  })
})
