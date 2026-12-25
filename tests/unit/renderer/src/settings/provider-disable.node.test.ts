import { describe, expect, it } from 'vitest'
import { targets } from '@src/shared/provider-settings'
import { disables, newlyDisabled, withoutDisabling } from '@src/renderer/src/settings/provider-disable'

const claude = targets.background.instanceId
const codex = targets.chat.instanceId
const gemini = targets.gemini.instanceId
const stored = { disabled: [codex] }

describe('Was ein Entwurf der Anbieter abschaltet (app-rahmen/86, Entscheidung 4)', () => {
  it('neu abgeschaltet sind nur Installationen, die gespeichert noch an sind, in der Reihenfolge des Entwurfs', () => {
    expect(newlyDisabled({ disabled: [gemini, codex, claude] }, stored)).toEqual([gemini, claude])
    expect(newlyDisabled({ disabled: [codex] }, stored)).toEqual([])
  })

  it('eine neu abgeschaltete Installation schaltet ab; wieder an schaltet nichts ab', () => {
    expect(disables({ disabled: [codex, claude] }, stored)).toBe(true)
    expect(disables({ disabled: [] }, stored)).toBe(false)
    expect(disables({ disabled: [codex] }, stored)).toBe(false)
  })

  it('ohne gespeicherten Stand schaltet nichts ab', () => {
    expect(newlyDisabled({ disabled: [claude] }, undefined)).toEqual([])
    expect(disables({ disabled: [claude] }, undefined)).toBe(false)
  })
})

describe('Der Entwurf ohne das unbestätigte Abschalten (Review)', () => {
  it('was gespeichert an ist, bleibt an; wieder Angeschaltetes und andere Felder bleiben, wie sie sind', () => {
    const draft = { disabled: [gemini, claude], remember: true }
    expect(withoutDisabling(draft, stored)).toEqual({ disabled: [], remember: true })
    expect(withoutDisabling({ disabled: [codex] }, stored)).toEqual({ disabled: [codex] })
  })

  it('ohne gespeicherten Stand bleibt der Entwurf', () => {
    const draft = { disabled: [claude] }
    expect(withoutDisabling(draft, undefined)).toBe(draft)
  })
})
