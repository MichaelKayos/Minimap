import { describe, expect, it } from 'vitest'
import { dialogKey, type DialogKeyEvent } from '../../../../../../src/renderer/src/components/workflow/dialog-keys'

const press = (patch: Partial<DialogKeyEvent> = {}): DialogKeyEvent => ({
  key: 'Enter',
  ctrlKey: false,
  metaKey: false,
  repeat: false,
  isComposing: false,
  target: { tagName: 'INPUT', type: 'text' },
  ...patch
})

describe('Tastatur der Workflow-Dialoge', () => {
  it('schickt mit Enter allein in einem Textfeld nichts ab (workflow-board/37)', () => {
    expect(dialogKey(press(), 'ctrlKey')).toBe('block')
    expect(dialogKey(press({ target: { tagName: 'INPUT', type: 'checkbox' } }), 'ctrlKey')).toBe('block')
    expect(dialogKey(press({ target: { tagName: 'SELECT' } }), 'ctrlKey')).toBe('block')
  })

  it('lässt Enter in mehrzeiligen Feldern und auf Knöpfen wirken', () => {
    expect(dialogKey(press({ target: { tagName: 'TEXTAREA' } }), 'ctrlKey')).toBe('pass')
    expect(dialogKey(press({ target: { tagName: 'BUTTON', type: 'button' } }), 'ctrlKey')).toBe('pass')
    expect(dialogKey(press({ target: { tagName: 'INPUT', type: 'submit' } }), 'ctrlKey')).toBe('pass')
  })

  it('bestätigt mit der Taste des Systems aus jedem Feld', () => {
    expect(dialogKey(press({ ctrlKey: true }), 'ctrlKey')).toBe('submit')
    expect(dialogKey(press({ ctrlKey: true, target: { tagName: 'TEXTAREA' } }), 'ctrlKey')).toBe('submit')
    expect(dialogKey(press({ metaKey: true }), 'metaKey')).toBe('submit')
    // Strg auf dem Mac ist nicht das Kürzel.
    expect(dialogKey(press({ ctrlKey: true }), 'metaKey')).toBe('block')
  })

  it('bestätigt nicht wiederholt, beim Zusammensetzen von Zeichen oder während geschrieben wird', () => {
    expect(dialogKey(press({ ctrlKey: true, repeat: true }), 'ctrlKey')).toBe('swallow')
    expect(dialogKey(press({ ctrlKey: true, isComposing: true }), 'ctrlKey')).toBe('swallow')
    expect(dialogKey(press({ ctrlKey: true }), 'ctrlKey', true)).toBe('swallow')
  })

  it('übergeht andere Tasten', () => {
    expect(dialogKey(press({ key: 'a' }), 'ctrlKey')).toBe('pass')
  })
})
