import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { FILE_REASONS } from '@src/shared/file-problem'
import {
  OWN_TOOL_NAMES,
  ownToolDescriptions,
  ownToolInputs,
  TOOL_REASONS,
  toolReasonMessage,
  toolResultText
} from '@src/shared/local-agent/tools'

describe('Gründe der Werkzeuge (G14)', () => {
  it('enthält jeden Grund des Datei-Ports', () => {
    for (const reason of FILE_REASONS) expect(TOOL_REASONS).toContain(reason)
  })

  it('hat zu jedem Grund einen kurzen Satz ohne Pfad', () => {
    for (const reason of TOOL_REASONS) {
      const message = toolReasonMessage(reason)
      expect(message).toMatch(/^Error: \S/)
      expect(message.length).toBeLessThan(120)
    }
  })

  it('gibt einen Grund als kurzen englischen Satz ans Modell', () => {
    expect(toolResultText({ text: 'ok' })).toBe('ok')
    expect(toolResultText({ reason: 'old-ambiguous' })).toMatch(/^Error: old occurs more than once/)
  })
})

describe('Eingaben der eigenen Werkzeuge (G14)', () => {
  const valid = (name: keyof typeof ownToolInputs, input: unknown): boolean =>
    v.safeParse(ownToolInputs[name], input).success

  it('hat zu jedem Werkzeug Schema und Beschreibung', () => {
    for (const name of OWN_TOOL_NAMES) {
      expect(ownToolInputs[name]).toBeDefined()
      expect(ownToolDescriptions[name].length).toBeGreaterThan(20)
    }
  })

  it('read_file: offset und limit ganze Zahlen ab 1', () => {
    expect(valid('read_file', { path: 'a' })).toBe(true)
    expect(valid('read_file', { path: 'a', offset: 3, limit: 10 })).toBe(true)
    expect(valid('read_file', { path: 'a', offset: 0 })).toBe(false)
    expect(valid('read_file', { path: 'a', limit: 1.5 })).toBe(false)
    expect(valid('read_file', {})).toBe(false)
  })

  it('search und edit_file: kein leeres pattern oder old', () => {
    expect(valid('search', { pattern: '' })).toBe(false)
    expect(valid('search', { pattern: 'x', path: 'src' })).toBe(true)
    expect(valid('edit_file', { path: 'a', old: '', new: 'x' })).toBe(false)
    expect(valid('edit_file', { path: 'a', old: 'x', new: '' })).toBe(true)
  })

  it('nimmt keine unbekannten Felder', () => {
    expect(valid('list_dir', { path: '.', recursive: true })).toBe(false)
    expect(valid('write_file', { path: 'a', content: 'x', overwrite: true })).toBe(false)
  })
})
