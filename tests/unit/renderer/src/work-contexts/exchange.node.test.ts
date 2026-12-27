import { describe, expect, it } from 'vitest'
import { de } from '@src/shared/i18n/de'
import type { Assignment } from '@src/shared/work-contexts/assignments'
import type { ExchangePreview } from '@src/shared/work-contexts/exchange'
import {
  defaultTarget,
  exportTargets,
  outcomeText,
  previewState,
  rowName,
  writable
} from '@src/renderer/src/work-contexts/exchange'

const words = de.workContextExchange
const row = (path: string, status: Assignment['status'], checkoutId: string): Assignment => ({
  contextId: '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11',
  checkoutId,
  path,
  title: 'Export',
  state: 'active',
  created: 1,
  status,
  here: false
})
const preview = (patch: Partial<ExchangePreview>): ExchangePreview => ({
  path: '.minimap/contexts/x.md',
  checkoutId: 'c',
  state: 'update',
  rows: [
    { id: 'a', part: 'section', name: 'Ziel', change: 'changed', before: ['alt'], after: ['neu'] },
    { id: 'b', part: 'section', name: '', change: 'removed' },
    { id: 'c', part: 'section', name: 'Tests', change: 'same', after: ['gleich'] }
  ],
  withheld: { private: 0, notExported: 0 },
  choices: [],
  refused: [],
  expect: { revision: 1, digest: '0123456789abcdef', file: 'v', target: '0123456789abcdef' },
  ...patch
})

describe('Reiter Markdown (Ticket 67)', () => {
  it('bietet nur vorhandene zugeordnete Arbeitskopien an und belegt nur die aktuelle vor', () => {
    const rows = [row('/a', 'present', 'c1'), row('/b', 'missing', 'c2'), row('/c', 'replaced', 'c3')]
    expect(exportTargets(rows).map((item) => item.checkoutId)).toEqual(['c1'])
    expect(defaultTarget(exportTargets(rows), (path) => path === '/a')).toBe('c1')
    expect(defaultTarget(exportTargets(rows), () => false)).toBeUndefined()
  })

  it('zeigt den Zustand als Wort mit Grund oder Zahl der Unterschiede', () => {
    expect(previewState(preview({}), words)).toBe('Änderungen · 2 Unterschiede')
    expect(previewState(preview({ state: 'protected', cause: 'changed' }), words)).toBe(
      'Geschützt · Außerhalb geändert · erst abgleichen'
    )
    expect(writable(preview({ state: 'protected' }))).toBe(false)
    expect(writable(preview({ state: 'same' }))).toBe(false)
  })

  it('nennt einen nicht mehr freigegebenen Teil ohne Namen und den Ausgang als Satz', () => {
    expect(rowName({ id: 'b', part: 'section', name: '', change: 'removed' }, words)).toBe('Nicht mehr freigegeben')
    expect(outcomeText({ kind: 'stopped', cause: 'target' }, words, 'x.md')).toBe('Abgebrochen · Ziel geändert')
    expect(outcomeText({ kind: 'written', revision: 2, path: 'x.md' }, words, 'x.md')).toBe('Geschrieben · x.md')
  })
})
