import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { fileRequestsSchema, sameBinding } from '@src/shared/interactions/file-access'

describe('Dateien einer Custom-Seite (Ticket 10)', () => {
  it('nimmt relative Pfade mit Zweck an', () => {
    expect(v.is(fileRequestsSchema, [{ id: 'plan', path: 'docs/plan.json', purpose: 'Plan zeigen' }])).toBe(true)
  })

  it('lehnt eine Endung ab, die der Gast nie laden könnte', () => {
    for (const path of ['docs/plan.md', 'tools/setup.exe', 'docs/ohne-endung'])
      expect(v.is(fileRequestsSchema, [{ id: 'x', path, purpose: 'p' }]), path).toBe(false)
  })

  it.each([
    ['absolut', '/etc/passwd.txt'],
    ['Laufwerk', 'C:/Windows/win.txt'],
    ['nach oben', '../geheim.txt'],
    ['Punktdatei', '.env.json'],
    ['Rückstrich', 'docs\\plan.json'],
    ['leerer Name', 'docs//plan.json'],
    ['zu tief', 'a/b/c/d/e/f/g/h/i.json']
  ])('lehnt einen fremden Pfad ab: %s', (_name, path) => {
    expect(v.is(fileRequestsSchema, [{ id: 'x', path, purpose: 'p' }])).toBe(false)
  })

  it('lehnt doppelte IDs, leeren Zweck und mehr als acht Dateien ab', () => {
    const file = { id: 'a', path: 'a.json', purpose: 'p' }
    expect(v.is(fileRequestsSchema, [file, file])).toBe(false)
    expect(v.is(fileRequestsSchema, [{ ...file, purpose: ' ' }])).toBe(false)
    const many = Array.from({ length: 9 }, (_, index) => ({ ...file, id: `f${index}` }))
    expect(v.is(fileRequestsSchema, many)).toBe(false)
  })

  it('eine Freigabe passt nur zu derselben Fassung, Session und Datei', () => {
    const granted = { version: 1, sessionId: 's1', target: '/p/a.json#1:2#h' }
    expect(sameBinding(granted, { ...granted })).toBe(true)
    expect(sameBinding(granted, { ...granted, version: 2 })).toBe(false)
    expect(sameBinding(granted, { ...granted, sessionId: 's2' })).toBe(false)
    expect(sameBinding(granted, { ...granted, target: '/p/a.json#1:3#h' })).toBe(false)
  })
})
