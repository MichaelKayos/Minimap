/**
 * `definePlugin` ist nur für den Kern (erweiterungen/25): Nutzer-Erweiterungen entstehen allein aus dem Manifest
 * (`manifestToPlugin`). Ein `origin: 'user'` scheitert an der Typprüfung.
 */
import { describe, expect, it } from 'vitest'
import { definePlugin } from '@src/shared/plugins/define'

const base = { id: 'probe', contract: {}, messages: { de: {}, en: {} }, settings: {}, menuCommands: {}, pages: {} }

describe('definePlugin (erweiterungen/25)', () => {
  it('nimmt origin core, origin user scheitert an der Typprüfung', () => {
    // @ts-expect-error Nutzer-Erweiterungen entstehen nur aus dem Manifest (`manifestToPlugin`).
    definePlugin({ ...base, origin: 'user' })
    expect(definePlugin({ ...base, origin: 'core' }).origin).toBe('core')
    expect(definePlugin(base).origin).toBeUndefined()
  })
})
