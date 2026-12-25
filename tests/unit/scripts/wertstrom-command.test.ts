// `npm run wertstrom:spur` als Befehl: die Tickets dieses Repositorys wie auf dem Board, Aufruf und Exit-Codes.
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createWorkflowReader } from '@src/main/workflow/read'
import { absolutePath } from '@src/shared/brands'
import { isBlank, isProven, traceTicket } from '@src/shared/workflow/plan-trace'
import { wertstrom } from '../../../scripts/dev/wertstrom-command.ts'
import { readBoard } from '../../../scripts/project-kit/board.ts'
import { projectFiles } from '../../../scripts/project-kit/files.ts'

const PLAN = '.scratch/demo/specs/suche.md'
let root = ''

const put = (path: string, text: string | Uint8Array) => writeFile(join(root, path), text)
const ticket = (criteria: string) =>
  `# 01: Suche\n\n**Status:** claimed\n\nPlan: [Suche](../specs/suche.md)\n\n**Anforderungen:** A1\n\n${criteria}\n`

beforeEach(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-spur-')))
  await mkdir(join(root, '.scratch/demo/specs'), { recursive: true })
  await mkdir(join(root, '.scratch/demo/issues'))
  const sections = '## Problem\n\nP\n\n## Hypothese\n\nH\n\n## Ziel\n\nZ\n\n## Anforderungen\n\n'
  await put(PLAN, `# Suche\n\n${sections}- **A1** · muss · Findet · Quelle: Interview 3\n`)
  await put('.scratch/demo/issues/01-suche.md', ticket('- [x] Findet\n  - Beleg: test · grün · abc1234'))
})
afterEach(() => rm(root, { recursive: true, force: true }))

// Über 2000 Tickets, zweimal gelesen: Frist weiter als die Vorgabe von 5 s.
it(
  'liest jedes Ticket unter .scratch/ mit Status, Kriterien und Belegen wie das Board',
  { timeout: 60_000 },
  async () => {
    const repository = process.cwd()
    const traced = readBoard(projectFiles(repository)).tickets.map(traceTicket)
    const board = await createWorkflowReader()(environmentFiles, absolutePath(repository), '.scratch')
    const bySpur = traced.map(({ file, status, criteria }) => ({
      file,
      status,
      criteria: criteria.length,
      proven: criteria.filter(isProven).length
    }))
    const byBoard = board.tickets.map(({ path, status, criteria }) => ({
      file: path,
      status,
      criteria: criteria.length,
      // Einen Beleg mit stehen gebliebenem Platzhalter zählt nur das Board (Beispiel unten).
      proven: criteria.filter(({ checked, evidence }) => checked && evidence?.some(({ text }) => !isBlank(text))).length
    }))
    expect(byBoard.length).toBeGreaterThan(0)
    expect(bySpur).toEqual(byBoard)
  }
)

describe('npm run wertstrom:spur', () => {
  it('schreibt den Bericht oder JSON und endet ohne Lücke mit 0', () => {
    const { out, err, exitCode } = wertstrom([PLAN, '--streng', '--belegt'], root)
    expect({ err, exitCode }).toEqual({ err: '', exitCode: 0 })
    expect(out).toContain('| A1 | muss | demo/01-suche | 1 von 1 |')
    const json = JSON.parse(wertstrom([join(root, PLAN), '--json'], root).out)
    expect(json).toMatchObject({ coverage: { criteria: { total: 1, proven: 1 } }, gaps: [] })
  })

  it('zählt dieselben Kriterien und Belege wie das Board, nur keinen mit stehen gebliebenem Platzhalter', async () => {
    const proven = '- [x] Findet\n  - Beleg: test · grün · abc1234\n- [x] Schnell\n  - Beleg: manuell · angesehen\n'
    const rest =
      '- [x] Ohne Beleg\n- [x] Kein Commit\n  - Beleg: test · grün\n- [ ] Offen\n  - Beleg: manuell · angesehen\n'
    await put(
      '.scratch/demo/issues/01-suche.md',
      ticket(`${proven}${rest}- [x] Platzhalter\n  - Beleg: manuell · <was>`)
    )
    const board = await createWorkflowReader()(environmentFiles, absolutePath(root), '.scratch')
    const criteria = board.tickets.flatMap((read) => read.criteria)
    const onBoard = criteria.filter(({ checked, evidence }) => checked && evidence?.length).length
    const { coverage, requirements } = JSON.parse(wertstrom([PLAN, '--json'], root).out)
    expect({ onBoard, total: criteria.length }).toEqual({ onBoard: 3, total: 6 })
    expect(coverage.criteria).toEqual({ total: criteria.length, proven: onBoard - 1 })
    expect(requirements).toMatchObject([{ id: 'A1', criteria: criteria.length, proven: onBoard - 1 }])
  })

  it('nennt ein Ticket mit riesigem Bereich in Worten und liest die übrigen', async () => {
    await put('.scratch/demo/issues/02-gross.md', ticket('- [ ] K').replace('A1\n', 'A1-A200000000\n'))
    const { out, err, exitCode } = wertstrom([PLAN, '--streng'], root)
    expect({ err, exitCode }).toEqual({ err: '', exitCode: 1 })
    expect(out).toContain('| A1 | muss | demo/01-suche | 1 von 1 |')
    expect(out).toContain(
      '- demo/02-gross: nennt den Bereich A1-A200000000, der sich nicht aufzählen lässt (zu groß oder rückwärts)'
    )
  })

  it('endet mit --streng bei einer Lücke und mit --belegt auch bei einem offenen Kriterium mit 1', async () => {
    await put('.scratch/demo/issues/01-suche.md', ticket('- [ ] Findet'))
    expect(wertstrom([PLAN], root).exitCode).toBe(0)
    expect(wertstrom([PLAN, '--streng'], root).exitCode).toBe(0)
    expect(wertstrom([PLAN, '--belegt'], root).exitCode).toBe(1)
    await put('.scratch/demo/issues/01-suche.md', ticket('- [x] Findet'))
    expect(wertstrom([PLAN], root).exitCode).toBe(0)
    expect(wertstrom([PLAN, '--streng'], root).exitCode).toBe(1)
  })

  it('nennt ein unlesbares Ticket und endet mit 1, statt es still zu übergehen', async () => {
    await put('.scratch/demo/issues/02-latin.md', Buffer.from([0x23, 0x20, 0xe4]))
    const { out, err, exitCode } = wertstrom([PLAN], root)
    expect({ err, exitCode }).toEqual({
      err: '.scratch/demo/issues/02-latin.md ist kein Text in UTF-8',
      exitCode: 1
    })
    expect(out).toContain('demo/01-suche')
  })

  it.each([[[]], [['--json']], [['.scratch/demo']], [['fehlt.md']]])('weist %j mit 2 ab', (args) => {
    expect(wertstrom(args, root)).toMatchObject({ out: '', exitCode: 2 })
  })
})
