/**
 * Die Zeile „Claude Code (Hintergrunddienst)“ (systemmonitor/03, Spec Q31):
 * Prozesse namens `claude` außerhalb der Prozessbäume von Minimap, zusammengezählt
 * als Schätzung. Die Prozesslisten je System stehen in
 * `fixtures/systemmonitor/claude-processes.json`.
 */
import { describe, expect, it } from 'vitest'
import { parseProcessList } from '@src/main/adapters/node-pty/process-list'
import { claudeCodeEstimate, isClaudeCommand } from '@src/main/system-monitor/claude-code'
import type { ClaudeCodeEstimate } from '@src/shared/system-monitor/snapshot'
import fixture from '@fixtures/systemmonitor/claude-processes.json'

interface Case {
  note: string
  system: string
  minimap: number[]
  ps: string[]
  expected: ClaudeCodeEstimate
}

describe('Claude Code im Systemmonitor: Erkennung aus der Prozessliste (systemmonitor/03)', () => {
  it.each((fixture.cases as Case[]).map((entry) => [`${entry.system}: ${entry.note}`, entry] as const))(
    '%s',
    (_, { minimap, ps, expected }) => {
      const estimate = claudeCodeEstimate(parseProcessList(ps.join('\n')), new Set(minimap))
      if (expected.state !== 'found' || estimate.state !== 'found') return expect(estimate).toEqual(expected)
      expect(estimate.processes).toBe(expected.processes)
      expect(estimate.cpuPercent).toBeCloseTo(expected.cpuPercent, 6)
      expect(estimate.memoryBytes).toBe(expected.memoryBytes)
    }
  )

  it('ohne Prozessliste (kein ps, Windows): nicht verfügbar', () => {
    expect(claudeCodeEstimate(undefined, new Set([1]))).toEqual({ state: 'unavailable' })
  })

  it('erkennt claude am Namen des Programms, auch über node oder bun, nicht an Wörtern darin', () => {
    for (const command of [
      'claude',
      'claude --bg-daemon',
      '/usr/local/bin/claude -p hallo',
      'node /opt/lib/node_modules/@anthropic-ai/claude-code/cli.js',
      'bun --smol /home/ana/.bun/bin/claude',
      '/home/ana/.local/share/claude/versions/2.1.3 --session 7f3a'
    ])
      expect(isClaudeCommand(command), command).toBe(true)
    for (const command of [
      '',
      'Claude',
      '/Applications/Claude.app/Contents/MacOS/Claude',
      'claude-monitor --watch',
      'vim claude',
      'grep claude notes.md',
      'node server.js claude',
      '/home/ana/claude/versions/notes'
    ])
      expect(isClaudeCommand(command), command).toBe(false)
  })
})
