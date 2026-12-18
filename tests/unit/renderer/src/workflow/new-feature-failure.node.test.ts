// Der Text zu einem Ergebnis, das kein neues Feature angelegt hat (infrastructure/24): vorher ein `switch` im Dialog.
import { describe, expect, it } from 'vitest'
import { featureFailureText } from '@src/renderer/src/workflow/new-feature-form'

const texts = {
  exists: 'gibt es',
  reserved: 'reserviert',
  invalidRoot: 'Wurzel',
  invalidName: 'Name',
  partial: (created: string[]) => `teils: ${created.join(', ')}`,
  writeFailed: (message: string) => `Fehler: ${message}`
}

describe('featureFailureText', () => {
  it('nennt für jedes Ergebnis seinen Text aus dem Katalog', () => {
    expect(featureFailureText({ kind: 'exists', path: 'a' }, texts)).toBe('gibt es')
    expect(featureFailureText({ kind: 'invalid', reason: 'reserved' }, texts)).toBe('reserviert')
    expect(featureFailureText({ kind: 'invalid', reason: 'root' }, texts)).toBe('Wurzel')
    expect(featureFailureText({ kind: 'invalid', reason: 'name' }, texts)).toBe('Name')
  })

  it('nennt beim Teilzustand den Fehler und was schon angelegt ist', () => {
    const text = featureFailureText({ kind: 'failed', created: ['spec.md'], reason: 'missing', entry: 'x' }, texts)
    expect(text).toMatch(/^Fehler: .+ teils: spec\.md$/)
  })
})
