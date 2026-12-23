import { expect, it } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { createWorkflowReader, readProjectIdeas } from '@src/main/workflow/read'
import { memoryFiles } from '@tests/fakes/memory-files'

it('liest Ideen getrennt vom Board und wählt je Nummer die erste lesbare Datei', async () => {
  const root = absolutePath('/projekt')
  const files = memoryFiles({
    '.scratch/ideen/02-z.md': '# Zweite',
    '.scratch/ideen/02-a.md': '# Erste',
    '.scratch/ideen/03-a.md': new Uint8Array([255]),
    '.scratch/ideen/03-b.md': '# Lesbar',
    '.scratch/ideen/04-kaputt.md': new Uint8Array([255]),
    '.scratch/ideen/spec.md': '# Kein Feature',
    '.scratch/ideen/issues/01-schief.md': '# Kein Ticket',
    '.scratch/suche/spec.md': '---\nideas: ["ideen/03","ideen/99"]\n---\n'
  })
  const board = await createWorkflowReader()(files, root, '.scratch')
  expect(board.features.map(({ id, ideas }) => ({ id, ideas }))).toEqual([
    { id: 'suche', ideas: ['ideen/03', 'ideen/99'] }
  ])
  expect(board.tickets).toEqual([])
  const { ideas } = await readProjectIdeas(files, root)
  expect(ideas.map((i) => [i.id, i.title])).toEqual([
    ['ideen/02', 'Erste'],
    ['ideen/03', 'Lesbar']
  ])
  expect(await readProjectIdeas(files, root, '../andere')).toEqual({ ideas: [] })
})
