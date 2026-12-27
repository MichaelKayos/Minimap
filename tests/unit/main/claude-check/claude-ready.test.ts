import { describe, expect, it, vi } from 'vitest'
import { createClaudeReady } from '@src/main/claude-check/claude-ready'

describe('Claude Code bereit (app-rahmen/32)', () => {
  it('ist beim Start nicht bereit und meldet nur echte Wechsel', () => {
    const claude = createClaudeReady()
    const changed = vi.fn()
    const stop = claude.onChanged(changed)
    expect(claude.ready()).toBe(false)
    claude.set(false)
    expect(changed).not.toHaveBeenCalled()
    claude.set(true)
    expect(claude.ready()).toBe(true)
    expect(changed).toHaveBeenCalledOnce()
    stop()
    claude.set(false)
    expect(changed).toHaveBeenCalledOnce()
  })

  it('prüft, bis die Prüfung zu Ende ist; „nicht bereit“ gilt erst danach', () => {
    const claude = createClaudeReady()
    expect(claude.checking()).toBe(true)
    claude.set(false, true)
    expect(claude.checking()).toBe(true)
    claude.set(false)
    expect(claude.checking()).toBe(false)
    // Eine zweite Prüfung im Betrieb ist wieder offen; ein bereiter Anbieter reicht schon vorher.
    claude.set(false, true)
    expect(claude.checking()).toBe(true)
    claude.set(true, true)
    expect(claude.checking()).toBe(false)
  })
})
