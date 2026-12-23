import { describe, expect, it } from 'vitest'
import { trailingActions } from '@src/renderer/src/workflow/review-pane'

describe('trailingActions', () => {
  it('unter Änderungen und Notizen steht die Entscheidung', () => {
    expect(trailingActions({ guided: false, tab: 'changes', editingStep: undefined })).toBe(true)
    expect(trailingActions({ guided: false, tab: 'notes', editingStep: true })).toBe(true)
  })

  it('die Übersicht und die geführte Prüfung zeigen sie selbst', () => {
    expect(trailingActions({ guided: false, tab: 'overview', editingStep: false })).toBe(false)
    expect(trailingActions({ guided: true, tab: 'changes', editingStep: false })).toBe(false)
  })

  it('im Ablauf nur, solange kein Schritt bearbeitet wird', () => {
    expect(trailingActions({ guided: false, tab: 'runbook', editingStep: false })).toBe(true)
    expect(trailingActions({ guided: false, tab: 'runbook', editingStep: true })).toBe(false)
  })
})
