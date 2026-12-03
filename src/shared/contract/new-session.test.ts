import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { newSession } from './new-session'

const accepts = (schema: v.GenericSchema, input: unknown): boolean => v.safeParse(schema, input).success

describe('Vertrag Neue Session', () => {
  const request = { folder: '', name: '', prompt: '' }

  it('startet mit und ohne Eingabe aus dem Dialog', () => {
    expect(accepts(newSession.start.input, { requestId: 1 })).toBe(true)
    expect(accepts(newSession.start.input, { request, requestId: 1 })).toBe(true)
    expect(accepts(newSession.start.input, { request: { ...request, model: 'opus', permissionMode: 'plan' }, requestId: 1 })).toBe(true)
  })

  it('weist unbekannte Werte und fehlende Felder ab', () => {
    expect(accepts(newSession.start.input, { request: { ...request, model: 'gpt' }, requestId: 1 })).toBe(false)
    expect(accepts(newSession.start.input, { request: { folder: '' }, requestId: 1 })).toBe(false)
    expect(accepts(newSession.claudeDefaults.input, { folder: 'src', model: '' })).toBe(false)
    expect(accepts(newSession.claudeDefaults.input, { folder: 'src' })).toBe(true)
  })
})
