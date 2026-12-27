import { safeParse } from 'valibot'
import { describe, expect, it } from 'vitest'
import { initialMemory, inboxMemory } from '@src/shared/agent-inbox/view-memory'

describe('Gedächtnis der Inbox nach app-rahmen/87', () => {
  it('ein gespeicherter Reiter „settings“ führt zu den Nachrichten; Gelesenes und Angeheftetes bleiben', () => {
    const seen = ['c7214167-1c9a-4203-8f5c-f945d169af2d']
    const pinned = ['f5163bae-6909-43bd-bcd1-b8d667981722']
    const stored = {
      ...initialMemory(),
      preferences: { ...initialMemory().preferences, tab: 'settings', section: 'rights', compact: true },
      seen,
      pinned
    }
    const parsed = safeParse(inboxMemory, stored)
    expect(parsed.success).toBe(true)
    if (!parsed.success) return
    expect(parsed.output.preferences.tab).toBe('messages')
    expect(parsed.output.preferences.compact).toBe(true)
    expect('section' in parsed.output.preferences).toBe(false)
    expect(parsed.output.seen).toEqual(seen)
    expect(parsed.output.pinned).toEqual(pinned)
  })
})
