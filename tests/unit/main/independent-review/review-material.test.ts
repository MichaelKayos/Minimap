import { it, expect, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { ticket } from '@tests/unit/builders'
import { reviewMaterial } from '@src/main/independent-review/review-material'
import type { ReviewDiff } from '@src/shared/git/review-diff'
import { independentMaterialBudget } from '@src/shared/workflow/independent-review'

const root = absolutePath('/app')
const item = ticket({
  worktree: '/tree',
  comments: 'Beurteilung',
  criteria: [{ checked: true, label: 'Fremdes Kriterium' }]
})
const original = {
  format: 1 as const,
  startedAt: 1,
  commit: 'b'.repeat(40),
  hash: 'old',
  path: item.path,
  title: 'Dialog',
  description: 'Speichern',
  criteria: ['Schließen'],
  sections: [],
  sources: []
}
const file = { path: 'a.ts', added: 1, deleted: 0, change: 'modified' as const, from: null }
const details = {
  ok: true as const,
  head: 'a'.repeat(40),
  files: [file, { ...file, path: item.path }],
  fileCount: 2,
  uncommitted: [],
  locked: false,
  ahead: 1,
  behind: 0,
  commits: []
}
const diff = {
  hunks: [{ header: '@@', lines: [{ kind: 'added' as const, old: null, new: 1, text: 'code change' }] }],
  binary: false
}
type Details = Omit<typeof details, 'uncommitted'> & { uncommitted: unknown[] }
/** Eine eigene Lesung je Aufruf, wie `Worktrees.reviewRead`. */
function trees(listing: Partial<Details> = {}, diffOf: (file: string) => ReviewDiff = () => diff) {
  const reviewDiff = vi.fn(async (_root: string, input: { path: string; source: string; file: string }) =>
    diffOf(input.file)
  )
  return {
    reviewDiff,
    reviewRead: vi.fn(async (at: string) => ({
      details: { ...details, ...listing } as never,
      diff: (input: { path: string; source: 'committed' | 'open'; file: string }) => reviewDiff(at, input)
    }))
  }
}
it('trennt Original und tatsächlichen Diff vom Urteil und den Häkchen der umsetzenden Session', async () => {
  const worktrees = trees()
  const result = await reviewMaterial(root, item, original, worktrees)
  expect(result?.brief).toContain('Schließen')
  expect(result?.brief).toContain('code change')
  expect(result?.brief).not.toContain('Fremdes Kriterium')
  expect(result?.brief).not.toContain('Beurteilung')
  expect(worktrees.reviewDiff).toHaveBeenCalledTimes(1)
})
it('verweigert unvollständiges Prüfmaterial', async () => {
  const worktrees = trees({}, () => ({ reason: 'too-large' }))
  expect(await reviewMaterial(root, item, original, worktrees)).toBeUndefined()
  expect(await reviewMaterial(root, item, null, worktrees)).toBeUndefined()
})

it('liest erst die committeten, dann die offenen Dateien und lässt umbenannte Ticketdateien aus', async () => {
  const open = { path: 'b.ts', from: null, change: 'modified' as const, staging: 'unstaged' as const }
  const uncommitted = [
    { ...open, path: 'kopie.md', from: item.path },
    open,
    { ...open, path: '.minimap/workflow.json' }
  ]
  const worktrees = trees({ uncommitted })
  await reviewMaterial(root, item, original, worktrees)
  expect(worktrees.reviewDiff.mock.calls).toEqual([
    [root, { path: '/tree', source: 'committed', file: 'a.ts' }],
    [root, { path: '/tree', source: 'open', file: 'b.ts' }]
  ])
})
it('lässt Belege unter issues/assets aus und nennt binäre Dateien ohne Inhalt', async () => {
  const image = { ...file, path: '.scratch/feature/issues/assets/beleg.png' }
  const logo = { ...file, path: 'logo.png' }
  const worktrees = trees({ files: [file, image, logo], fileCount: 3 }, (name) =>
    name === 'logo.png' ? { reason: 'binary' } : diff
  )
  const result = await reviewMaterial(root, item, original, worktrees)
  expect(worktrees.reviewDiff.mock.calls.map(([, input]) => input.file)).toEqual(['a.ts', 'logo.png'])
  expect(JSON.parse(result!.brief).changes[1]).toEqual({
    source: 'committed',
    path: 'logo.png',
    from: null,
    change: 'modified',
    binary: true
  })
  expect(result?.binary).toEqual(['logo.png'])
})
it('behält die Fassung, wenn ein Commit nur Ticketdateien ändert', async () => {
  const before = await reviewMaterial(root, item, original, trees())
  const after = await reviewMaterial(root, item, original, trees({ head: 'c'.repeat(40) }))
  expect(after?.revision).toBe(before?.revision)
  expect(after?.head).toBe('c'.repeat(40))
})
it('hält das Material samt Auftrag im Budget der Review', async () => {
  const line = { kind: 'added' as const, old: null, new: 1, text: '"'.repeat(1000) }
  const big = { hunks: [{ header: '@@', lines: Array.from({ length: 10 }, () => line) }], binary: false }
  const many = Array.from({ length: 4 }, (_, index) => ({ ...file, path: `f${index}.ts` }))
  const fits = await reviewMaterial(
    root,
    item,
    original,
    trees({ files: many, fileCount: 4 }, () => big)
  )
  expect(fits!.brief.length).toBeLessThanOrEqual(independentMaterialBudget)
  const more = Array.from({ length: 5 }, (_, index) => ({ ...file, path: `f${index}.ts` }))
  expect(
    await reviewMaterial(
      root,
      item,
      original,
      trees({ files: more, fileCount: 5 }, () => big)
    )
  ).toBeUndefined()
})
