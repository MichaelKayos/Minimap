// Die Pläne eines Features für die Projektkarte (projektkarte/09), gelesen aus Dateien im Speicher.
import { expect, it } from 'vitest'
import * as v from 'valibot'
import { absolutePath, entryPath } from '@src/shared/brands'
import { featurePlansSchema } from '@src/shared/project-map'
import { criteriaOf } from '@src/shared/workflow/ticket-body'
import { readFeaturePlans } from '@src/main/workflow'
import { memoryFiles } from '@tests/fakes/memory-files'
import { ticket } from '@tests/unit/builders'

const PATH = '.scratch/alpha/specs/suche.md'
const PLAN = `# Suche

## Anforderungen

- **A1** · muss · Findet nach Titel · Quelle: Interview 3
- **A2** · Findet nach Text
- ~~**A3** · kann · Sucht im Netz~~ · entfallen 01.12.2026: zu groß

## Gates

| Gate | Datum | Urteil | Wer | Beleg |
| --- | --- | --- | --- | --- |
| G1 | 2026-12-01 | nicht erfüllt | lm | Befund |
| G1 | 2026-12-02 | erfüllt | lm | Interview 3 |
| G2 | | <offen> | | |
| G11 | 2026-12-20 | unbekannt | lm | – |
`
const TICKET = `# 01: Suche bauen

Plan: [Suche](../specs/suche.md)

**Anforderungen:** A1

- [x] Findet
  - Beleg: test · grün · abc1234
- [x] Schnell
`
const tickets = [
  ticket({ title: 'Suche bauen', markdown: TICKET, criteria: criteriaOf(TICKET) }),
  ticket({ path: '.scratch/alpha/issues/02-x.md', markdown: TICKET.replace('suche.md', 'anderes.md') })
]
const read = (files: ReturnType<typeof memoryFiles>) =>
  readFeaturePlans(files, absolutePath('/a'), entryPath('.scratch/alpha'), tickets)

it('verbindet Anforderungen mit Tickets und belegten Kriterien und lässt die Dateien unverändert', async () => {
  const files = memoryFiles({ [PATH]: PLAN })
  const before = new Map(files.contents())
  const result = v.parse(featurePlansSchema, await read(files))
  expect(result.plans[0]).toMatchObject({ path: PATH, title: 'Suche' })
  expect(result.plans[0]?.requirements).toEqual([
    {
      id: 'A1',
      text: 'Findet nach Titel',
      priority: 'muss',
      sourced: true,
      dropped: false,
      tickets: [
        { path: '.scratch/alpha/issues/01-ticket.md', number: '01', title: 'Suche bauen', criteria: 2, proven: 1 }
      ]
    },
    { id: 'A2', text: 'Findet nach Text', priority: undefined, sourced: false, dropped: false, tickets: [] },
    { id: 'A3', text: 'Sucht im Netz', priority: 'kann', sourced: false, dropped: true, tickets: [] }
  ])
  expect(files.contents()).toEqual(before)
})

it('nimmt je Gate die letzte Zeile und trennt das Urteil zur Wirkung ab', async () => {
  const result = await read(memoryFiles({ [PATH]: PLAN }))
  expect('plans' in result && result.plans[0]).toMatchObject({
    gates: [
      { id: 'G1', verdict: 'erfüllt', evidenced: true },
      { id: 'G2', verdict: '', evidenced: false }
    ],
    outcome: { id: 'G11', verdict: 'unbekannt', evidenced: false }
  })
})

it('übergeht Pläne ohne Kennungen, andere Dateien und einen fehlenden Ordner', async () => {
  const old = '# Alt\n\n## Anforderungen\n\n1. Ohne Kennung\n'
  expect(await read(memoryFiles({ [PATH]: old, '.scratch/alpha/specs/a.txt': PLAN }))).toEqual({ plans: [] })
  expect(await read(memoryFiles({}))).toEqual({ plans: [] })
})

it('nennt einen Grund, wenn sich ein Plan nicht lesen lässt', async () => {
  expect(await read(memoryFiles({ [PATH]: new Uint8Array([0, 255]) }))).toEqual({ reason: 'unavailable' })
})
