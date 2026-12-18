import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TextLineMatch } from '@src/shared/text-search'
import {
  TEXT_DELAY_MS,
  snippetParts,
  textSource,
  type TextLinks,
  type TextSourceInput
} from '@src/renderer/src/search/sources/text'
import { lineMatch } from '@tests/fakes/text-search'

/** Eine Textsuche von Hand: Der Test meldet Stücke und das Ende. */
function manualRun() {
  const runs: {
    query: string
    signal: AbortSignal
    found: (matches: readonly TextLineMatch[]) => void
    end: (failure?: 'rg-missing' | 'failed', truncated?: boolean) => void
  }[] = []
  const run: TextSourceInput['run'] = (query, signal, found) =>
    new Promise((resolve) =>
      runs.push({ query, signal, found, end: (failure, truncated) => resolve({ failure, truncated }) })
    )
  return { run, runs }
}

function source(fields: Partial<TextLinks> = {}) {
  const { run, runs } = manualRun()
  const links = {
    ticketOf: (path: string) =>
      path === '.scratch/suche/issues/06-text.md'
        ? { number: '06', title: 'Textsuche mit ripgrep', feature: 'Suche' }
        : undefined,
    showFile: vi.fn(),
    openTicket: vi.fn(),
    ...fields
  }
  const input: TextSourceInput = { run, links: () => Promise.resolve(links) }
  return { input: links, runs, text: textSource(input) }
}

const progress = () => ({ partial: vi.fn(), failed: vi.fn(), truncated: vi.fn() })

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('Quelle „Text“ (suche/06, Q22, Q23)', () => {
  it('fragt unter zwei Zeichen nicht und erst nach einer kurzen Pause', async () => {
    const { text, runs } = source()
    expect(await text.search('s', new AbortController().signal)).toEqual([])
    void text.search('su', new AbortController().signal)
    await vi.advanceTimersByTimeAsync(TEXT_DELAY_MS - 1)
    expect(runs).toEqual([])
    await vi.advanceTimersByTimeAsync(1)
    expect(runs.map(({ query }) => query)).toEqual(['su'])
  })

  it('neue Eingabe während der Pause: keine Suche', async () => {
    const { text, runs } = source()
    const controller = new AbortController()
    const found = text.search('suche', controller.signal)
    controller.abort()
    expect(await found).toEqual([])
    await vi.runAllTimersAsync()
    expect(runs).toEqual([])
  })

  it('streamt die Treffer, je Datei mit Kopf; Tickets mit Nummer, Titel und Feature', async () => {
    const { text, runs } = source()
    const report = progress()
    const found = text.search('suche', new AbortController().signal, report)
    await vi.advanceTimersByTimeAsync(TEXT_DELAY_MS)
    runs[0]!.found([lineMatch('src/search/a.ts', 4, 'const suche = 1', 'suche')])
    expect(report.partial).toHaveBeenLastCalledWith([expect.objectContaining({ line: 4 })])
    runs[0]!.found([lineMatch('.scratch/suche/issues/06-text.md', 2, 'Die Suche läuft', 'suche')])
    runs[0]!.found([lineMatch('src/b\u0007/c‮d.ts', 1, 'suche', 'suche')])
    runs[0]!.end()
    const hits = await found
    expect(hits).toHaveLength(3)
    // Dateinamen sind nicht vertrauenswürdig: Steuerzeichen wie unter „Dateien“ als „�“.
    expect(hits[2]!.group).toMatchObject({ parts: [{ text: 'c�d.ts' }], context: 'src/b�' })
    expect(hits[0]).toMatchObject({
      source: 'text',
      line: 4,
      beside: true,
      group: { key: 'src/search/a.ts', parts: [{ text: 'a.ts' }], glyph: { file: 'a.ts' }, context: 'src/search' }
    })
    expect(hits[0]!.parts).toEqual([
      { text: 'const ', match: false },
      { text: 'suche', match: true },
      { text: ' = 1', match: false }
    ])
    expect(hits[1]).toMatchObject({
      beside: false,
      group: { parts: [{ text: '#06 Textsuche mit ripgrep' }], icon: 'ticket', context: 'Suche' }
    })
    expect(report.failed).not.toHaveBeenCalled()
  })

  it('meldet einen Ausfall (ripgrep fehlt), die Treffer bleiben leer', async () => {
    const { text, runs } = source()
    const report = progress()
    const found = text.search('suche', new AbortController().signal, report)
    await vi.advanceTimersByTimeAsync(TEXT_DELAY_MS)
    runs[0]!.end('rg-missing')
    expect(await found).toEqual([])
    expect(report.failed).toHaveBeenCalledExactlyOnceWith('rg-missing')
  })

  it('meldet, wenn ripgrep an der Grenze aufhörte; nach neuer Eingabe nicht mehr', async () => {
    const { text, runs } = source()
    const report = progress()
    const found = text.search('suche', new AbortController().signal, report)
    await vi.advanceTimersByTimeAsync(TEXT_DELAY_MS)
    runs[0]!.found([lineMatch('src/a.ts', 1, 'suche', 'suche')])
    runs[0]!.end(undefined, true)
    expect(await found).toHaveLength(1)
    expect(report.truncated).toHaveBeenCalledOnce()

    const later = progress()
    const controller = new AbortController()
    const stopped = text.search('suchen', controller.signal, later)
    await vi.advanceTimersByTimeAsync(TEXT_DELAY_MS)
    controller.abort()
    runs[1]!.end(undefined, true)
    await stopped
    expect(later.truncated).not.toHaveBeenCalled()
  })

  it('öffnet eine Datei an Zeile und Spalte, hier oder daneben, ein Ticket in den Ticket-Details', async () => {
    const { text, runs, input } = source()
    const found = text.search('suche', new AbortController().signal)
    await vi.advanceTimersByTimeAsync(TEXT_DELAY_MS)
    runs[0]!.found([
      lineMatch('src/a.ts', 7, '  // suche', 'suche'),
      lineMatch('.scratch/suche/issues/06-text.md', 2, 'Die Suche', 'suche')
    ])
    runs[0]!.end()
    const [file, ticket] = await found
    text.open(file!, 'here')
    text.open(file!, 'beside')
    text.open(ticket!, 'here')
    // Ohne Fundstelle oder mit der eines Chats öffnet die Quelle nichts.
    text.open({ ...file!, place: undefined }, 'here')
    text.open({ ...file!, place: { kind: 'chat', threadId: 'a', messageId: 'm' } }, 'here')
    await vi.runAllTimersAsync()
    expect(file!.place).toEqual({ kind: 'file', path: 'src/a.ts', line: 7, column: 6 })
    expect(input.showFile).toHaveBeenCalledTimes(2)
    expect(input.showFile).toHaveBeenNthCalledWith(1, 'src/a.ts', { line: 7, column: 6 }, 'here')
    expect(input.showFile).toHaveBeenNthCalledWith(2, 'src/a.ts', { line: 7, column: 6 }, 'beside')
    expect(input.openTicket).toHaveBeenCalledExactlyOnceWith('.scratch/suche/issues/06-text.md')
  })
})

describe('Ausschnitt einer Fundstelle', () => {
  it('beginnt an einer Wortgrenze kurz vor der Fundstelle, mit „…“, und markiert jede Fundstelle', () => {
    const text = `${'wort '.repeat(20)}hier ist die Suche und noch eine suche`
    const parts = snippetParts(lineMatch('a', 1, text, 'Suche'))
    expect(parts[0]).toEqual({ text: '…', match: false })
    expect(parts[1]!.text.startsWith('wort ')).toBe(true)
    expect(parts.filter(({ match }) => match).map(({ text: part }) => part)).toEqual(['Suche'])
    const both = snippetParts({
      text: 'eine Suche, noch eine suche',
      ranges: [
        { start: 5, end: 10 },
        { start: 22, end: 27 }
      ]
    })
    expect(both.map(({ text: part, match }) => (match ? `[${part}]` : part)).join('')).toBe(
      'eine [Suche], noch eine [suche]'
    )
  })
})
