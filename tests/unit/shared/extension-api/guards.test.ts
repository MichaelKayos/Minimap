import { describe, expect, it } from 'vitest'
import { blockedWrite, updateRefusal } from '@src/shared/extension-api/guards'

describe('Sicherheitsgurte der API v1 (erweiterungen/09, Q6)', () => {
  it.each([
    '.claude/settings.json',
    '.claude/settings.local.json',
    '.claude/agents/review.md',
    '.claude/skills/x/SKILL.md',
    'pakete/web/.claude/commands/neu.md',
    '.claude-plugin/marketplace.json',
    '.mcp.json',
    'CLAUDE.md',
    'CLAUDE.local.md',
    'src/renderer/CLAUDE.md',
    'Claude.md',
    '.CLAUDE/settings.json',
    '.claude\\settings.json'
  ])('Schreiben in %s ist verweigert (Dateien von Claude Code)', (entry) => {
    expect(blockedWrite(entry)).toBe(true)
  })

  it.each(['.minimap/extensions/fremd/main.js', '.minimap/extension-settings/probe.json'])(
    'Schreiben in %s ist verweigert (nur der Kern schreibt dort)',
    (entry) => {
      expect(blockedWrite(entry)).toBe(true)
    }
  )

  it.each([
    'x/../.minimap/extensions/y/dist/main.js',
    'x/./../.minimap/extension-settings/probe.json',
    'x\\..\\.minimap\\extensions\\y\\main.js',
    '../.minimap/extensions/y/main.js',
    'docs/../CLAUDE.md'
  ])('Schreiben in %s ist verweigert (.. und . zählen wie aufgelöst)', (entry) => {
    expect(blockedWrite(entry)).toBe(true)
  })

  it.each([
    'README.md',
    '.claude/../README.md',
    'docs/claude.md.bak',
    'claude/notizen.md',
    '.minimap/workflow.json',
    '.scratch/erweiterungen/issues/09.md',
    'mcp.json',
    'my.claude/x.md'
  ])('Schreiben in %s ist erlaubt', (entry) => {
    expect(blockedWrite(entry)).toBe(false)
  })

  it('update ohne expect ist verweigert, auch wenn die Datei erlaubt wäre', () => {
    expect(updateRefusal('README.md', undefined)).toBe('expect-required')
    expect(updateRefusal('README.md', {} as never)).toBe('expect-required')
    expect(updateRefusal('README.md', { version: '' })).toBe('expect-required')
    expect(updateRefusal('README.md', { version: 1 } as never)).toBe('expect-required')
    expect(updateRefusal('README.md', { version: 'v1' })).toBeUndefined()
  })

  it('update mit expect in eine gesperrte Datei ist verweigert', () => {
    expect(updateRefusal('CLAUDE.md', { version: 'v1' })).toBe('blocked')
    expect(updateRefusal('.claude/settings.json', 'absent')).toBe('blocked')
  })

  it('update mit expect in eine erlaubte Datei geht durch', () => {
    expect(updateRefusal('README.md', { version: 'v1' })).toBeUndefined()
    expect(updateRefusal('docs/neu.md', 'absent')).toBeUndefined()
  })
})
