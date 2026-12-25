/**
 * Zusatzargumente umgehen feste Werte nicht (cli-aufrufe/08, Review): Codex `-c` auf einen festen Schlüssel, auf eine
 * Tabelle darüber oder einen Schlüssel darunter ist `flag-locked`; Claude-Flags unter einem anderen Namen (`-r`,
 * `--allowed-tools`, `--x=wert`) ebenso. Einstellbare Geschwister bleiben frei; die unbeaufsichtigten Wege nehmen
 * Zusätze wie `--dangerously-skip-permissions` (Pro-Modus, Q49).
 */
import { describe, expect, it } from 'vitest'
import { extraProblems } from '@src/shared/cli-calls/compose'

const first = (path: string, extra: readonly string[]) => extraProblems(path, extra).find(Boolean)

describe('Codex -c über Tabellen (Q32)', () => {
  it.each([
    ['fester Schlüssel', ['-c', 'model_provider="x"']],
    ['Tabelle über einem festen Schlüssel', ['-c', 'shell_environment_policy={exclude=[]}']],
    ['Tabelle des Anbieters', ['-c', 'model_providers={}']],
    ['Tabelle des eigenen Anbieters', ['-c', 'model_providers.openai_chatgpt_plan={}']],
    ['Schlüssel unter einem festen', ['-c', 'shell_environment_policy.exclude.0="X"']],
    ['mit Anführungszeichen', ['-c', 'shell_environment_policy."exclude"=[]']],
    ['mit Leerzeichen', ['-c', ' model_provider = "x"']],
    ['--config=', ['--config=model_providers={}']],
    ['-c ohne Leerzeichen', ['-cmodel_provider="x"']],
    ['Tabelle über dem Server minimap', ['-c', 'mcp_servers={}']],
    ['Server minimap', ['-c', 'mcp_servers.minimap.url="x"']]
  ])('%s ist flag-locked', (_case, extra) => {
    expect(first('codex.chat', extra)).toBe('flag-locked')
  })

  it('einstellbare Geschwister und fremde Tabellen bleiben frei', () => {
    expect(first('codex.chat', ['-c', 'features.unified_exec=true'])).toBeUndefined()
    expect(first('codex.chat', ['-c', 'windows.sandbox="elevated"'])).toBeUndefined()
    expect(first('codex.chat', ['-c', 'mcp_servers.eigen.command="x"'])).toBeUndefined()
    expect(first('codex.chat', ['-c', 'model_reasoning_summary="auto"'])).toBeUndefined()
  })
})

describe('Claude-Flags unter anderem Namen', () => {
  it.each([
    ['--allowed-tools', 'claude.chat', ['--allowed-tools', 'Bash']],
    ['--disallowed-tools', 'claude.chat', ['--disallowed-tools=Read']],
    ['-r für --resume', 'claude.chat', ['-r', 'abc']],
    ['-r mit Wert', 'claude.chat', ['-rabc']],
    ['--resume=', 'claude.chat', ['--resume=abc']],
    ['--print für -p', 'claude.turn', ['--print']],
    ['--allowed-tools im Turn', 'claude.turn', ['--allowed-tools=Bash']]
  ])('%s ist flag-locked', (_case, path, extra) => {
    expect(first(path, extra)).toBe('flag-locked')
  })

  it('freie Flags bleiben frei', () => {
    expect(first('claude.chat', ['--add-dir', '../docs'])).toBeUndefined()
    expect(first('claude.chat', ['--append-system-prompt=kurz'])).toBeUndefined()
  })

  it('die unbeaufsichtigten Wege nehmen --dangerously-skip-permissions (Q49)', () => {
    expect(first('claude.background', ['--dangerously-skip-permissions'])).toBeUndefined()
    expect(first('claude.autopilot', ['--dangerously-skip-permissions'])).toBeUndefined()
  })
})
