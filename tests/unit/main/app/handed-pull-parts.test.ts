/** Was der Autopilot für übergebene Pull Requests aus Dateien und Board liest (remote-control/24). */
import { expect, it, vi } from 'vitest'
import { handedPullsWith } from '@src/main/app/handed-pull-parts'
import { absolutePath } from '@src/shared/brands'
import { memoryFiles } from '@tests/fakes/memory-files'

const root = absolutePath('/repo')
const tree = absolutePath('/repo-baum')
const issue = (name: string) => `.scratch/export/issues/${name}.md`

function parts(create = vi.fn()) {
  const files = memoryFiles({
    [issue('01-a')]: '# 01: A\n\n**Status:** resolved\n',
    [issue('02-b')]: '# 02: B\n\n**Status:** ready-for-agent\n'
  })
  const boardConfig = { read: (_root: string, defaults: unknown) => ({ value: defaults }) }
  return handedPullsWith({} as never, { files, boardConfig, worktrees: { create } } as never)!
}

it('nennt die Tickets der Beschreibung und ob sie gebaut sind', async () => {
  const { tickets, ticket } = parts()
  const listed = await tickets(tree, `## Tickets\n\n- \`${issue('01-a')}\`\n- \`${issue('02-b')}\``)
  expect(listed).toEqual([issue('01-a'), issue('02-b')])
  expect(await ticket(root, tree, issue('01-a'))).toMatchObject({ built: true, ticket: { title: 'A' } })
  expect(await ticket(root, tree, issue('02-b'))).toMatchObject({ built: false })
  expect(await ticket(root, tree, issue('03-c'))).toBeUndefined()
  expect(await ticket(root, tree, '../fremd.md')).toBeUndefined()
})

it('legt den Worktree am Stand des Pull Requests an und nennt keinen, wenn es scheitert', async () => {
  const create = vi.fn(async () => ({ path: tree, branch: 'minimap/autopilot' }) as object)
  const { worktree } = parts(create)
  expect(await worktree(root, 'a'.repeat(40))).toBe(tree)
  expect(create.mock.calls[0]).toMatchObject([root, { kind: 'new', base: 'a'.repeat(40) }, undefined, 'autopilot'])
  create.mockResolvedValue({ reason: 'worktree' })
  expect(await worktree(root, 'a'.repeat(40))).toBeUndefined()
})

it('gibt es ohne GitHub nicht', () => {
  expect(handedPullsWith(undefined, {} as never)).toBeUndefined()
})
