// Die Spur eines Plans (`npm run wertstrom:spur`): Anforderungen, Tickets, Belege und Gates an kleinen Beispielen.
import { describe, expect, it } from 'vitest'
import { readEvidence } from '@src/shared/workflow/evidence'
import { entryPath } from '@src/shared/brands'
import { readTicket as readBoardTicket } from '@src/shared/workflow/markdown'
import { trace as traceOf } from '@src/shared/workflow/plan-gaps'
import { readPlan, traceTicket } from '@src/shared/workflow/plan-trace'
import { report, withTexts } from '../../../scripts/lib/wertstrom.mjs'

/** Ein Ticket, wie das Board es liest, mit seinem Bezug zum Plan; das Board nimmt nur nummerierte Dateien. */
function readTicket(text: string, file: string) {
  const ticket = readBoardTicket(entryPath('.scratch/demo/issues/01-x.md'), text, '')
  if (!ticket) throw new Error('kein Ticket')
  return traceTicket({ ...ticket, path: entryPath(file) })
}
const trace = (...args: Parameters<typeof traceOf>) => withTexts(traceOf(...args))

const PLAN = '.scratch/demo/specs/suche.md'
const plan = `# Suche

## Problem

Nutzer finden Tickets nicht. Quelle: Interview 3

## Hypothese

Wir glauben, dass eine Suche hilft.

## Ziel

unbekannt

## Anforderungen

- **A1** · muss · Findet nach Titel · Quelle: Interview 3
- **A2** · soll · Findet nach Text · Quelle: <…>
- **A3** · muss · Merkt den Suchtext · Quelle: ADR 12
- ~~**A4** · muss · Sucht im Netz~~ · entfallen 01.12.2026: zu groß

\`\`\`markdown
- **A9** · muss · Beispiel im Codeblock
\`\`\`

## Gates

| Gate | Datum | Urteil | Wer | Beleg |
| --- | --- | --- | --- | --- |
| G1 | 2026-12-01 | nicht erfüllt | lm | Befund 2 |
| G1 | 2026-12-02 | erfüllt | lm | Interview 3 |
| G4 | 2026-12-02 | übersprungen | lm | |
`
const ticket = (extra: string, status = 'ready-for-agent') => `# 01: Suche

**Status:** ${status}

Plan: [Suche](../specs/suche.md) · Entscheidung 1

${extra}

## Comments

- [x] Kein Kriterium
`

const run = (...files: string[]) =>
  trace(
    readPlan(plan),
    PLAN,
    files.map((text, i) => readTicket(text, `.scratch/demo/issues/0${i + 1}-x.md`))
  )

describe('Spur eines Plans', () => {
  it('liest Anforderungen mit Rang, Quelle und Streichung und übergeht Codeblöcke', () => {
    expect(readPlan(plan).requirements).toEqual([
      { id: 'A1', text: 'Findet nach Titel', dropped: false, priority: 'muss', sourced: true },
      { id: 'A2', text: 'Findet nach Text', dropped: false, priority: 'soll', sourced: false },
      { id: 'A3', text: 'Merkt den Suchtext', dropped: false, priority: 'muss', sourced: true },
      { id: 'A4', text: 'Sucht im Netz', dropped: true, priority: 'muss', sourced: false }
    ])
  })

  it('nimmt je Gate die letzte Zeile und meldet ein übersprungenes ohne Grund', () => {
    const { gates, gaps } = run()
    expect(gates.map((g) => [g.id, g.verdict])).toEqual([
      ['G1', 'erfüllt'],
      ['G4', 'übersprungen']
    ])
    expect(gaps.filter((g) => g.kind === 'gate')).toEqual([
      { kind: 'gate', where: 'G4', text: 'übersprungen ohne Grund' }
    ])
  })

  it('zählt Belege statt Häkchen', () => {
    const { requirements, coverage, gaps } = run(
      ticket('**Anforderungen:** A1\n\n- [x] Findet\n  - Beleg: test · grün · abc1234\n- [x] Schnell\n- [ ] Leer')
    )
    expect(requirements[0]).toMatchObject({ criteria: 3, proven: 1 })
    expect(coverage).toEqual({ requirements: { total: 3, withTicket: 1 }, criteria: { total: 3, proven: 1 } })
    expect(gaps.filter((g) => g.kind === 'beleg').map((g) => g.text)).toEqual(['ohne Beleg: Schnell'])
  })

  it('verlangt in einem geschlossenen Ticket jeden Beleg', () => {
    const { gaps } = run(ticket('**Anforderungen:** A1\n\n- [ ] Offen', 'resolved'))
    expect(gaps).toContainEqual({ kind: 'beleg', where: '.scratch/demo/issues/01-x.md', text: 'ohne Beleg: Offen' })
  })

  it('nennt Muss-Anforderungen ohne Ticket, fremde, gestrichene und fehlende Bezüge', () => {
    const { gaps } = run(ticket('**Anforderungen:** A1, A4, A7\n\n- [ ] K'), ticket('- [ ] K'))
    const texts = gaps.map((g) => `${g.kind} ${g.text}`)
    expect(texts).toEqual(
      expect.arrayContaining([
        'ticket hat kein Ticket',
        'gestrichen nennt die gestrichene A4',
        'unbekannt nennt A7, die der Plan nicht kennt',
        'ohneBezug nennt keine Anforderung',
        'abschnitt Ziel fehlt'
      ])
    )
    expect(gaps.filter((g) => g.kind === 'ticket').map((g) => g.where)).toEqual(['A3'])
  })

  it('nennt einen Bereich mit unbekannten Kennungen in einer Zeile, so wie er im Ticket steht', () => {
    const result = run(ticket('**Anforderungen:** A1-A900, A901\n\n- [ ] K'))
    expect(result.gaps.filter((g) => g.kind === 'unbekannt').map((g) => g.text)).toEqual([
      'nennt im Bereich A1-A900 Kennungen, die der Plan nicht kennt',
      'nennt A901, die der Plan nicht kennt'
    ])
    expect(report(result)).toContain('- demo/01-x: nennt im Bereich A1-A900 Kennungen, die der Plan nicht kennt\n')
  })

  it('nennt einen Bereich mit gestrichenen Kennungen in einer Zeile, je Ticket und je Nennung', () => {
    const dropped = Array.from({ length: 900 }, (_, i) => `- ~~**A${i + 1}** · muss · Alt~~ · entfallen: zu groß`)
    const result = trace(readPlan(`# Alt\n\n## Anforderungen\n\n${dropped.join('\n')}\n`), PLAN, [
      readTicket(ticket('**Anforderungen:** A1-A900, A7, A7\n\n- [ ] K'), '.scratch/demo/issues/01-x.md'),
      readTicket(ticket('**Anforderungen:** A899 bis A901\n\n- [ ] K'), '.scratch/demo/issues/02-x.md')
    ])
    const mentions = result.gaps.filter((g) => g.kind === 'gestrichen' || g.kind === 'unbekannt')
    expect(mentions.map((g) => `${g.where}: ${g.text}`)).toEqual([
      '.scratch/demo/issues/01-x.md: nennt im Bereich A1-A900 gestrichene Kennungen',
      '.scratch/demo/issues/01-x.md: nennt die gestrichene A7',
      '.scratch/demo/issues/02-x.md: nennt im Bereich A899 bis A901 gestrichene Kennungen',
      '.scratch/demo/issues/02-x.md: nennt im Bereich A899 bis A901 Kennungen, die der Plan nicht kennt'
    ])
  })

  it('nennt einen Plan ohne Anforderungen und Tickets ohne Kriterien', () => {
    const { gaps } = trace(readPlan('# Alt\n'), PLAN, [readTicket(ticket(''), '.scratch/demo/issues/01-x.md')])
    expect(gaps.map((g) => `${g.where}: ${g.text}`)).toEqual([
      'Plan: Problem fehlt',
      'Plan: Hypothese fehlt',
      'Plan: Ziel fehlt',
      'Plan: Anforderungen fehlen',
      '.scratch/demo/issues/01-x.md: hat keine Abnahmekriterien'
    ])
  })

  it('übergeht Tickets anderer Pläne und verworfene', () => {
    const other = ticket('**Anforderungen:** A1\n\n- [ ] K').replace('suche.md', 'anderes.md')
    expect(run(other, ticket('**Anforderungen:** A1\n\n- [ ] K', 'wontfix')).coverage.requirements.withTicket).toBe(0)
  })

  it.each([
    'test · grün · abc1234',
    'manuell · angesehen',
    'test',
    'test · grün',
    'manuell · ',
    'foto · grün · abc1234',
    'befehl · läuft · nicht-hex',
    'test · a · abc1234 · b'
  ])('zählt „%s“ als Beleg genau dann, wenn die App ihn liest', (evidence) => {
    const { criteria } = readTicket(ticket(`- [x] K\n  - Beleg: ${evidence}`), '.scratch/demo/issues/01-x.md')
    expect(criteria[0]?.evidence === 1).toBe(readEvidence(evidence) !== undefined)
  })

  it('zählt einen stehen gebliebenen Platzhalter nicht als Beleg', () => {
    const { criteria } = readTicket(ticket('- [x] K\n  - Beleg: test · <text> · abc1234'), 'x.md')
    expect(criteria[0]?.evidence).toBe(0)
  })

  it.each([
    ['| G1 | d | nicht erfüllt | lm | Befund |', 'nicht erfüllt'],
    ['| G1 | d | | lm | Befund |', 'ohne Urteil'],
    ['| **G1** | d | erfüllt | l \\| m | |', 'ohne Beleg'],
    ['| G1 | d | erfüllt | lm | – |', 'ohne Beleg'],
    ['| G11 | d | verfehlt | lm | Interview |', undefined]
  ])('liest das Gate %s', (row, text) => {
    const { gaps } = trace(readPlan(`# X\n\n## Gates\n\n${row}\n`), PLAN, [])
    expect(gaps.find((g) => g.kind === 'gate')?.text).toBe(text)
  })

  it('liest Umbruch, Bereiche und doppelte Kennungen und übergeht Kommentare', () => {
    const text = `# X\r\n\r\n## Anforderungen\r\n\r\n- **A1** · muss · Lang\r\n  weiter · Quelle: ADR 1\r\n* **A2:** · muss · B · Quelle: ADR 1\r\n- **A2** · muss · C · Quelle: ADR 1\r\n<!--\r\n- **A8** · muss · D\r\n-->\r\n`
    const read = readPlan(text)
    expect(read.requirements.map((r) => [r.id, r.sourced])).toEqual([
      ['A1', true],
      ['A2', true],
      ['A2', true]
    ])
    expect(trace(read, PLAN, []).gaps).toContainEqual({ kind: 'doppelt', where: 'A2', text: 'kommt mehrfach vor' })
    for (const range of ['A1–A3', 'A1 bis A3', 'A1, A2, A3'])
      expect(readTicket(ticket(`**Anforderungen:** ${range}`), 'x.md').requirements).toEqual(['A1', 'A2', 'A3'])
  })

  it('schreibt einen lesbaren Bericht', () => {
    const text = report(run(ticket('**Anforderungen:** A1\n\n- [x] K\n  - Beleg: test · grün · abc1234')))
    expect(text).toContain('| A1 | muss | demo/01-x | 1 von 1 |')
    expect(text).toContain('Kriterien mit Beleg: 1 von 1')
    expect(text).toMatch(/## \d+ Lücken/u)
  })

  it('zählt im Bericht eine Lücke und ein Kriterium in der Einzahl', () => {
    const result = run()
    const [gap] = result.gaps
    expect(report({ ...result, gaps: gap ? [gap] : [] })).toContain('\n## 1 Lücke\n')
    const coverage = { ...result.coverage, criteria: { total: 3, proven: 2 } }
    expect(report({ ...result, gaps: [], coverage })).toContain('Noch ohne Beleg: 1 Kriterium.')
    expect(report({ ...result, gaps: [], coverage: { ...coverage, criteria: { total: 3, proven: 1 } } })).toContain(
      'Noch ohne Beleg: 2 Kriterien.'
    )
  })
})
