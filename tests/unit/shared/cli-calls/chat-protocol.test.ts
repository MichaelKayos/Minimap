/**
 * Q47: Auf dem Claude-Chat (`claude.chat`) und der Prüfung ohne Werkzeuge sind `--strict-mcp-config` und die Zeilen
 * `tools` jedes Profils Protokoll: Die Prüfung beim `init` erwartet genau die Server und Werkzeuge des Aufrufs. Eine
 * gespeicherte Abweichung davon fällt beim Lesen weg (`invalid`, `flag-locked`), der Chat startet weiter. Die Wege im
 * Terminal bleiben einstellbar (Pro-Modus).
 */
import { describe, expect, it } from 'vitest'
import { entryProblem } from '@src/shared/cli-calls/compose'
import { profileEntryProblem } from '@src/shared/cli-calls/profile-overrides'
import { previewProfiles } from '@src/shared/cli-calls/profile-preview'
import { readCliCallPaths } from '@src/shared/cli-calls/stored'

const tools = { value: 'Read,Glob,Grep,AskUserQuestion,Edit,Write,Bash' }

describe('Q47: Server und Werkzeuge des Chats sind fest', () => {
  it('--strict-mcp-config ist auf Chat und Prüfung Protokoll', () => {
    expect(entryProblem('claude.chat', 'strict-mcp-config', 'absent')).toBe('flag-locked')
    expect(entryProblem('claude.sealed-review', 'strict-mcp-config', 'absent')).toBe('flag-locked')
  })

  it('die Zeilen tools jedes Profils sind fest, auch mit Shell', () => {
    for (const profile of ['approval', 'workspace', 'full'] as const)
      expect(profileEntryProblem('claude.chat', profile, 'tools', tools)).toBe('flag-locked')
    expect(profileEntryProblem('claude.chat', 'approval', 'tools', tools, true)).toBe('flag-locked')
  })

  it('die übrigen Zeilen bleiben einstellbar', () => {
    expect(profileEntryProblem('claude.chat', 'workspace', 'permission-mode', { value: 'auto' })).toBeUndefined()
    expect(profileEntryProblem('claude.chat', 'approval', 'permissions-ask', { value: '["Edit"]' })).toBeUndefined()
  })

  it('gespeicherte Abweichungen davon fallen beim Lesen weg, der Rest wirkt', () => {
    const { paths, invalid } = readCliCallPaths({
      paths: {
        'claude.chat': {
          entries: { 'strict-mcp-config': 'absent', 'no-chrome': 'absent' },
          profiles: { workspace: { tools, 'permission-mode': { value: 'auto' } } }
        }
      }
    })
    expect(paths['claude.chat']).toEqual({
      entries: { 'no-chrome': 'absent' },
      profiles: { workspace: { 'permission-mode': { value: 'auto' } } }
    })
    expect(invalid).toEqual([
      { path: 'claude.chat', part: 'entries', entry: 'strict-mcp-config', reason: 'flag-locked' },
      { path: 'claude.chat', part: 'profiles', profile: 'workspace', entry: 'tools', reason: 'flag-locked' }
    ])
  })

  it('die Vorschau zeigt die Zeilen tools fest', () => {
    for (const item of previewProfiles('claude.chat', {}))
      for (const row of item.rows.filter((candidate) => candidate.entry === 'tools')) expect(row.state).toBe('locked')
  })

  it('andere Wege behalten ihre Rolle (Kontingent einstellbar)', () => {
    expect(entryProblem('claude.quota', 'strict-mcp-config', 'absent')).toBeUndefined()
  })
})
