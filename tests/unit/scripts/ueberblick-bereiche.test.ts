// Ein Ordnergang für Board und `npm run ueberblick` (geteilte-domaene/15): dieselben Bereiche und Tickets aus demselben Ordner.
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createWorkflowReader } from '@src/main/workflow/read'
import { absolutePath } from '@src/shared/brands'
import { leseBereiche } from '../../../scripts/ueberblick/lesen.ts'

it('Board und Überblick zählen dieselben Bereiche, auch ohne spec.md mit issues/ oder map.md', async () => {
  const root = join(process.cwd(), 'fixtures/workflow-tracker')
  const board = await createWorkflowReader()(environmentFiles, absolutePath(root), 'tracker')
  const { bereiche, tickets } = await leseBereiche(root, 'tracker')

  // `agent-inbox` hat nur `issues/`, `terminal` eine `map.md`, `sessions` eine `spec.md`.
  expect(bereiche.map(({ id }) => id)).toEqual(['agent-inbox', 'sessions', 'terminal'])
  expect(bereiche).toEqual(board.features.map(({ id, title, epic }) => ({ id, title, epic })))
  expect(tickets.map(({ path }) => path)).toEqual(board.tickets.map(({ path }) => path))
})
