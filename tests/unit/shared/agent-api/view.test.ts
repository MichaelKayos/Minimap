import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { MAX_VIEW_TITLE, viewReportSchema, viewTitle } from '@src/shared/agent-api/view'

const parses = (value: unknown): boolean => v.safeParse(viewReportSchema, value).success

describe('viewReportSchema', () => {
  it('nimmt eine Ansicht mit Kennungen und kurzen Angaben', () => {
    expect(parses({ subject: { kind: 'file', entry: 'src/a.ts', line: 3 }, included: true })).toBe(true)
    expect(parses({ subject: { kind: 'grid', counts: { running: 2 } }, panes: [], included: false })).toBe(true)
  })

  it('weist Fremdes ab: unbekannte Art, fremde Felder, Inhalte und zu lange Texte', () => {
    expect(parses({ subject: { kind: 'chat' }, included: true })).toBe(false)
    expect(parses({ subject: { kind: 'file', entry: 'a.ts', content: 'geheim' }, included: true })).toBe(false)
    expect(
      parses({ subject: { kind: 'shell', terminalId: 't', title: 'x'.repeat(MAX_VIEW_TITLE + 1) }, included: true })
    ).toBe(false)
    expect(parses({ subject: { kind: 'grid', counts: { running: -1 } }, included: true })).toBe(false)
    expect(parses({ subject: { kind: 'page', page: 'archive' } })).toBe(false)
    expect(parses({ subject: { kind: 'page', page: 'archive' }, included: true, extra: 1 })).toBe(false)
  })

  it('nimmt höchstens acht weitere Felder', () => {
    const pane = { kind: 'page', page: 'archive' }
    expect(parses({ subject: pane, panes: Array.from({ length: 9 }, () => pane), included: true })).toBe(false)
  })
})

describe('viewTitle', () => {
  it('kürzt einen langen Titel so, dass das Schema ihn nimmt', () => {
    expect(viewTitle('x'.repeat(500))).toHaveLength(MAX_VIEW_TITLE)
    expect(viewTitle('kurz')).toBe('kurz')
  })
})
