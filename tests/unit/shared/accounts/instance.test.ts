import { describe, expect, it } from 'vitest'
import { isClaudeInstance, isFurtherAccount, providerOfInstance } from '@src/shared/accounts/instance'

describe('Instanz und Anbieter (mehrere-konten/04)', () => {
  it.each([
    ['claude', 'claude', true, false],
    ['claude:8d5f3b8e-6a3c-4f43-9d0b-0f6f8f5a1c11', 'claude', true, true],
    ['codex', 'codex', false, false],
    ['claudette', 'claudette', false, false]
  ])('%s gehört zu %s', (id, provider, claude, further) => {
    expect(providerOfInstance(id)).toBe(provider)
    expect(isClaudeInstance(id)).toBe(claude)
    expect(isFurtherAccount(id)).toBe(further)
  })
})
