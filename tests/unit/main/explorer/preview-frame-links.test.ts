import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import { LINK_GUARD_SCRIPT } from '../../../../src/main/explorer/preview-frame-links'
import { opensElsewhere } from '../../../../src/shared/preview-frame'

const left = { button: 0, ctrlKey: false, metaKey: false, shiftKey: false }

describe('opensElsewhere (html-vorschau 4.3)', () => {
  it('bleibt bei einem gewöhnlichen Klick ohne Ziel oder mit `_self` im Rahmen', () => {
    expect(opensElsewhere({ target: '' }, '', left)).toBe(false)
    expect(opensElsewhere({ target: '_self' }, '', left)).toBe(false)
  })

  it('erkennt jedes andere Ziel als neues Fenster', () => {
    for (const target of ['_blank', '_top', '_parent', 'irgendwas']) {
      expect(opensElsewhere({ target }, '', left), target).toBe(true)
    }
  })

  it('nimmt das Ziel aus `<base target>`, wenn der Link keines hat', () => {
    expect(opensElsewhere({ target: '' }, '_blank', left)).toBe(true)
    expect(opensElsewhere({ target: '_self' }, '_blank', left)).toBe(false)
  })

  it('erkennt die mittlere Taste und Strg, Cmd oder Umschalt als neues Fenster', () => {
    expect(opensElsewhere({ target: '' }, '', { ...left, button: 1 })).toBe(true)
    expect(opensElsewhere({ target: '' }, '', { ...left, ctrlKey: true })).toBe(true)
    expect(opensElsewhere({ target: '' }, '', { ...left, metaKey: true })).toBe(true)
    expect(opensElsewhere({ target: '' }, '', { ...left, shiftKey: true })).toBe(true)
  })

  it('übergeht die rechte Taste; sie öffnet das Kontextmenü, keinen Link', () => {
    expect(opensElsewhere({ target: '_blank' }, '', { ...left, button: 2 })).toBe(false)
  })
})

describe('LINK_GUARD_SCRIPT', () => {
  it('ist gültiges JavaScript', () => {
    expect(() => new Function(LINK_GUARD_SCRIPT)).not.toThrow()
  })

  it('gibt keinen Wert der Seite an den Hauptprozess zurück, auch mit überschriebenem addEventListener', () => {
    const page = { addEventListener: () => ({ gross: 'x'.repeat(1000), then: () => undefined }) }
    expect(runInNewContext(LINK_GUARD_SCRIPT, page)).toBeUndefined()
  })

  it('wirft nicht, wenn die Seite addEventListener werfen lässt; ins Protokoll kommt so nichts', () => {
    const page = {
      addEventListener: () => {
        throw new Error('von der Seite')
      }
    }
    expect(runInNewContext(LINK_GUARD_SCRIPT, page)).toBeUndefined()
  })
})
