import { describe, expect, it } from 'vitest'
import { ruleKeeps, type WatchRule } from '../../../../src/main/ports/file-watcher'
import cases from '../../../../fixtures/file-watcher/rule-keeps.json'

// Welche Pfade eine `WatchRule` behält, als Tabelle (technik/105), damit auch
// ein anderer Wächter dieselbe Regel liest.
describe('ruleKeeps', () => {
  it.each(cases as { name: string; rule: WatchRule; parts: string[]; expected: boolean }[])(
    '$name',
    ({ rule, parts, expected }) => {
      expect(ruleKeeps(rule, parts)).toBe(expected)
    }
  )
})
