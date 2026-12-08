import { describe, expect, it, vi } from 'vitest'

describe('Claude Code bereit (app-rahmen/32)', () => {
  it('ist beim Start nicht bereit und meldet nur echte Wechsel', async () => {
    vi.resetModules()
    const { claudeReady, onClaudeReadyChanged, setClaudeReady } = await import('../../../src/main/claude-ready')
    const changed = vi.fn()
    const stop = onClaudeReadyChanged(changed)
    expect(claudeReady()).toBe(false)
    setClaudeReady(false)
    expect(changed).not.toHaveBeenCalled()
    setClaudeReady(true)
    expect(claudeReady()).toBe(true)
    expect(changed).toHaveBeenCalledOnce()
    stop()
    setClaudeReady(false)
    expect(changed).toHaveBeenCalledOnce()
  })
})
