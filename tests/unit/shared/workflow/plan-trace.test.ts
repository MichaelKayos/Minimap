// Die Spur gegen fremde, präparierte Dateien (SPUR-1): Sie liest jedes Ticket eines Repositorys, auch das eines Klons.
import { describe, expect, it } from 'vitest'
import { entryPath } from '@src/shared/brands'
import { readTicket } from '@src/shared/workflow/markdown'
import { trace } from '@src/shared/workflow/plan-gaps'
import { readPlan, traceTicket } from '@src/shared/workflow/plan-trace'

const FILE = '.scratch/demo/issues/01-x.md'
const PLAN = '.scratch/demo/specs/suche.md'

function ticketOf(text: string) {
  const ticket = readTicket(entryPath(FILE), text, '')
  if (!ticket) throw new Error('kein Ticket')
  return traceTicket(ticket)
}
const requirement = (id: number) => `- **A${id}** · muss · Findet · Quelle: Interview 3\n`
const planOf = (count: number) =>
  '## Anforderungen\n\n' + Array.from({ length: count }, (_, i) => requirement(i + 1)).join('')

describe('Große Dateien', () => {
  // Je unter 1 MB, der Grenze je Datei; mit quadratischem Aufwand dauert jede davon viele Sekunden.
  const size = 100_000
  const linked = 'Plan: [Suche](../specs/suche.md)\n\n'
  it.each([
    ['offene Links im Plan', 'Plan: ' + ']('.repeat(size)],
    ['offene Links mit Ziel im Plan', 'Plan: ' + '](a'.repeat(size)],
    ['leere Links vor einer Klammer im Plan', 'Plan: ' + '](#'.repeat(size) + ')'],
    ['offene Links hinter einem ganzen', 'Plan: [a](b)' + '](a'.repeat(size)],
    ['offene Kommentare', '<!--'.repeat(size)],
    ['offene Kommentare hinter einem ganzen', '<!-- a -->' + '<!--'.repeat(size)],
    ['ein riesiger Bereich', '**Anforderungen:** A1-A200000000'],
    ['viele große Bereiche', '**Anforderungen:** ' + 'A1-A200000, '.repeat(size / 2)],
    ['viele kleine Bereiche', '**Anforderungen:** ' + 'A1-A900, '.repeat(size)],
    ['viele Kennungen', linked + '**Anforderungen:** ' + Array.from({ length: size }, (_, i) => `A${i + 1}`).join(' ')]
  ])('%s: lesbar in linearer Zeit', (_name, text) => {
    const start = performance.now()
    trace(readPlan(text), PLAN, [ticketOf(text)])
    expect(performance.now() - start).toBeLessThan(3000)
  })

  it('verbindet viele Anforderungen mit einem Ticket, das alle nennt und viele Kriterien hat', () => {
    const count = 20_000
    const ids = Array.from({ length: count }, (_, i) => `A${count - i}`).join(' ')
    const start = performance.now()
    const text = `${linked}**Anforderungen:** ${ids}\n\n${'- [ ] K\n'.repeat(count)}`
    const { coverage, requirements } = trace(readPlan(planOf(count)), PLAN, [ticketOf(text)])
    expect(coverage.requirements).toEqual({ total: count, withTicket: count })
    expect(requirements.at(-1)).toMatchObject({ criteria: count, proven: 0 })
    expect(performance.now() - start).toBeLessThan(3000)
  })
})

describe('Bereiche von Anforderungen', () => {
  const named = (text: string) => ticketOf(`Plan: [S](../specs/suche.md)\n\n**Anforderungen:** ${text}\n\n- [ ] K\n`)
  const gaps = (text: string) => trace(readPlan(planOf(3)), PLAN, [named(text)]).gaps.filter((g) => g.where === FILE)

  it('zählt sie auf, in der Reihenfolge des Textes und jede Kennung einmal', () => {
    expect(named('A7, A1–A3, A2 bis A4')).toMatchObject({
      requirements: ['A7', 'A1', 'A2', 'A3', 'A4'],
      unreadRanges: []
    })
    expect(named('A1–A1000').requirements).toHaveLength(1000)
  })

  it.each([
    'A1–A1001',
    'A1-A200000000',
    `A1 bis A${'9'.repeat(400)}`,
    `A${'9'.repeat(30)}–A${'9'.repeat(30)}`,
    'A3–A1'
  ])('nennt %s als Lücke, statt ihn zu zählen', (range) => {
    expect(named(`A2, ${range}`)).toMatchObject({ requirements: ['A2'], unreadRanges: [range] })
    expect(gaps(`A2, ${range}`)).toEqual([{ kind: 'bereich', where: FILE, subject: range }])
    // Er nennt Anforderungen, nur nicht lesbar.
    expect(gaps(range).map(({ kind }) => kind)).toEqual(['bereich'])
  })

  it('begrenzt alle Bereiche eines Tickets zusammen', () => {
    const { requirements, unreadRanges } = named('A1–A600, A601–A1200, A2001–A2400, A5')
    expect(requirements).toHaveLength(1000)
    expect(unreadRanges).toEqual(['A601–A1200'])
  })

  it('meldet unbekannte Kennungen eines Bereichs als eine Lücke, einzeln genannte je für sich', () => {
    const unknown = (subject: string) => ({ kind: 'unbekannt', where: FILE, subject })
    expect(gaps('A1-A900')).toEqual([unknown('A1-A900')])
    expect(gaps('A7, A2 bis A4, A8, A1–A3, A7, A2 bis A4')).toEqual(['A7', 'A2 bis A4', 'A8'].map(unknown))
    // Beide Nennungen stehen im Ticket, also nennt der Bericht beide.
    expect(gaps('A5, A4–A6')).toEqual(['A5', 'A4–A6'].map(unknown))
    expect(gaps('A1–A3')).toEqual([])
  })

  it('bleibt bei Tausenden Tickets mit einem zu weiten Bereich bei einer Lücke je Ticket', () => {
    const tickets = Array.from({ length: 4000 }, () => named('A1-A1000'))
    const found = trace(readPlan(planOf(3)), PLAN, tickets).gaps.filter(({ kind }) => kind === 'unbekannt')
    expect(found).toHaveLength(tickets.length)
  })
})

it.each([
  ['[a](<../specs/suche.md>)', [PLAN]],
  ['[a](../specs/suche.md#ziel) und [b](../specs/b.md "Titel")', [PLAN, '.scratch/demo/specs/b.md']],
  ['[a](#ziel) [b](../specs/suche.md)', [PLAN]],
  ['[a](<#ziel>)', ['.scratch/demo/issues/<']],
  ['[a](../specs/suche.md', []]
])('liest den Plan aus %s', (links, plans) => {
  expect(ticketOf(`Plan: ${links}\n`).plans).toEqual(plans)
})
