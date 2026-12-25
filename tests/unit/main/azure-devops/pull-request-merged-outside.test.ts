/** Ein Merge außerhalb von Minimap, den der Abgleich zuerst sieht (azure-devops/13): Dienst, echtes Git, Datensatz. */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { ok } from '../pull-requests/repo'
import { setup } from './pull-request-layers.testutil'

vi.setConfig({ testTimeout: 120_000, hookTimeout: 60_000 })
const MERGED = /state: merged[^]*merged_at: 2026-12-24T10:00:00\.123Z/

/** Gekoppelt und committet, dann beim Dienst abgeschlossen. */
async function mergedOutside() {
  const setting = await setup()
  const { azure, remote, pair, commit, service, root, record } = setting
  ok(await remote(pair))
  await commit()
  const answer = await azure.pullRequest({} as never, 12, new AbortController().signal)
  if ('reason' in answer) throw Error(answer.reason)
  const row = { ...answer.value, status: 'completed' as const, closedAt: '2026-12-24T10:00:00.1234567Z' }
  azure.pullRequests.mockImplementation(async (_at, _repository, { status }) => ({
    value: status === 'completed' ? [row] : []
  }))
  const sync = async () => ok(await service.sync(root, new AbortController().signal))
  return { ...setting, row, sync, before: await record() }
}
type Setting = Awaited<ReturnType<typeof mergedOutside>>

/** Der Datensatz liegt nach dem Merge in main und in einem weiteren Worktree; der des Branches ist weg. */
async function withoutBranchWorktree({ git, parts, root, file, worktree }: Setting, places: string[]) {
  const text = await readFile(file, 'utf8')
  await git('worktree', 'remove', '-f', '-f', worktree)
  const files = places.map((place) => join(place, '.minimap', 'pull-requests', basename(file)))
  for (const [index, path] of files.entries()) {
    if (places[index] !== root) await git('worktree', 'add', '-q', '-b', 'zweig-' + index, places[index]!, 'main')
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, text)
  }
  const known = places.map((place) => ({ key: place, path: absolutePath(place), busy: false }))
  parts.git.nativeFolders.list = async () => ({ value: known })
  return { text, read: () => Promise.all(files.map((path) => readFile(path, 'utf8'))) }
}

it('stehen Zustand und Zeit des Merges danach im Datensatz; der übrige Inhalt bleibt', async () => {
  const { sync, record, before } = await mergedOutside()
  expect(before).toContain('state: open')
  expect((await sync()).items).toMatchObject([{ merged: true, closed: true, title: 'CSV', description: 'Lokal' }])
  const after = await record()
  expect(after).toMatch(MERGED)
  expect(after).toContain('Lokal')
  expect(after).not.toContain('Fern')
  expect(after).toMatch(/assignees:\n\s+- Kim\n\s+- Rae/)
  // Ein weiterer Abgleich ändert nichts mehr.
  await sync()
  expect(await record()).toBe(after)
})

it('bleibt nach einem gescheiterten Eintrag gemergt; der nächste Abgleich trägt ihn nach', async () => {
  const { parts, sync, record, before } = await mergedOutside()
  vi.spyOn(parts.files, 'writeText').mockResolvedValueOnce({ reason: 'changed' } as never)
  expect((await sync()).items[0]?.merged).toBe(true)
  expect(await record()).toBe(before)
  await sync()
  expect(await record()).toMatch(MERGED)
})

it('ein verworfener PR gilt nicht als gemergt und bleibt im Datensatz, wie er ist', async () => {
  const { azure, row, sync, record, before } = await mergedOutside()
  azure.pullRequests.mockImplementation(async (_at, _repository, { status }) => ({
    value: status === 'abandoned' ? [{ ...row, status: 'abandoned' }] : []
  }))
  expect((await sync()).items[0]).toMatchObject({ merged: false, closed: true })
  expect(await record()).toBe(before)
})

it('schreibt ohne Worktree des Branches in die einzige Kopie', async () => {
  const setting = await mergedOutside()
  const { read } = await withoutBranchWorktree(setting, [setting.root])
  expect((await setting.sync()).items).toHaveLength(1)
  expect((await read())[0]).toMatch(MERGED)
})

it('macht aus gleichen Kopien in mehreren Worktrees keinen Konflikt', async () => {
  const setting = await mergedOutside()
  const { text, read } = await withoutBranchWorktree(setting, [setting.root, setting.worktree + '-zwei'])
  expect(await setting.sync()).toMatchObject({ invalid: 0, items: [{ merged: true }] })
  expect(await read()).toEqual([text, text])
})
