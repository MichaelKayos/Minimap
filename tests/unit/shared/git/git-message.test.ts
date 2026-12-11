import { describe, expect, it } from 'vitest'
import table from '@fixtures/git/git-message.json'
import { gitMessageOf, MAX_GIT_MESSAGE_CHARS } from '@src/shared/git/git-message'

describe("Git's Grund aus stderr (fixtures/git/git-message.json)", () => {
  it.each(table.cases)('$name', ({ run, expected }) => {
    expect(gitMessageOf(run) ?? null).toBe(expected)
  })

  it('eine lange Zeile endet nach höchstens 300 Zeichen auf „…“', () => {
    const shown = gitMessageOf({ stderr: 'x'.repeat(400) })
    expect(shown).toHaveLength(MAX_GIT_MESSAGE_CHARS)
    expect(shown?.endsWith('x…')).toBe(true)
  })

  it('genau 300 Zeichen bleiben ganz', () => {
    expect(gitMessageOf({ stderr: 'y'.repeat(MAX_GIT_MESSAGE_CHARS) })).toBe('y'.repeat(MAX_GIT_MESSAGE_CHARS))
  })
})
