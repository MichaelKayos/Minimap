import { describe, expect, it } from 'vitest'
import { claudeDefaults, type SettingsFile, type Variables } from '../../../../src/shared/claude/claude-settings'
import table from '../../../../fixtures/claude-settings/claude-settings.json'
import type { Model } from '../../../../src/shared/new-session'

interface Case {
  note: string
  files: SettingsFile[]
  variables: Variables
  chosenModel?: string
  expected: Record<string, string>
}

describe('claudeDefaults', () => {
  it.each(table.cases as Case[])('$note', ({ files, variables, chosenModel, expected }) => {
    const result = claudeDefaults(files, variables, chosenModel as Model | undefined)
    // Nicht gesetzte Werte fehlen in der Tabelle.
    expect(Object.fromEntries(Object.entries(result).filter(([, value]) => value !== undefined))).toEqual(expected)
  })
})
