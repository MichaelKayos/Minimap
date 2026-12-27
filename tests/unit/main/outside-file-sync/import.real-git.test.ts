import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, normalize } from 'node:path'
import { expect, it, onTestFinished, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { defaultImportOptions, type ImportResult } from '@src/shared/outside-import'
import { importGit } from '@src/main/adapters/git-cli/import-git'
import { spawnGit } from '@src/main/adapters/platform/git-launch'
import { outsideFiles } from '@src/main/adapters/node-files/outside-files'
import { createImportStore } from '@src/main/adapters/sqlite/import-store'
import { createImports } from '@src/main/outside-file-sync'
import { ConnectionScope } from '@src/main/page/connection-scope'
import { realGitRepo } from '../git/real-git'

function value<T>(res: ImportResult<T>) {
  if ('reason' in res) throw new Error(res.reason)
  return res.value
}
it('prüft künftige Ziele mit Git und schützt die lokale Bearbeitung beim erneuten Import', async () => {
  const { repo, git, env } = await realGitRepo()
  const project = absolutePath(normalize(repo))
  const source = join(project, '..', 'Extern')
  await mkdir(source)
  await writeFile(join(project, '.gitignore'), '*.bin\n')
  await writeFile(join(project, 'alt.md'), 'alt')
  await git('add', 'alt.md')
  const index = await readFile(join(repo, '.git/index'))
  for (const name of ['alt.md', 'Grün.bin', 'neu.md', '.env']) await writeFile(join(source, name), 'Quelle')
  const imports = createImports({
    files: outsideFiles(),
    store: createImportStore(join(project, '..', 'Profil')),
    git: importGit({ runGit: (args, options) => spawnGit('git', args, { ...options, env }) })
  })
  onTestFinished(() => imports.dispose())
  const session = imports.session(new ConnectionScope(vi.fn()), project)
  const { token } = session.grant([source])
  async function scan() {
    const id = value(session.scan({ token, options: { ...defaultImportOptions(), contents: true } }))
    const page = () => value(session.page({ id, offset: 0 }))
    await vi.waitFor(() => expect(page().done).toBe(true), { timeout: 10000 })
    const items = page().items
    return { id, items, entry: (name: string) => items.find((i) => i.target === name) }
  }
  const first = await scan()
  expect(first.entry('alt.md')).toMatchObject({ git: 'tracked', conflict: 'exists' })
  expect(first.entry('Grün.bin')?.git).toBe('ignored')
  expect(first.entry('neu.md')?.git).toBe('new')
  expect(first.entry('.env')?.sensitive).toBe(true)
  const decisions = first.items.map((item, index) => ({
    index,
    choice: item.sensitive ? ('skip' as const) : ('overwrite' as const),
    confirmed: false
  }))
  value(await session.start({ id: first.id, decisions }))
  await vi.waitFor(async () => expect(value(await imports.state(project)).runs[0]?.status).toBe('complete'), {
    timeout: 10000
  })
  expect(await readFile(join(project, 'alt.md'), 'utf8')).toBe('Quelle')
  await writeFile(join(project, 'alt.md'), 'lokale Überarbeitung')
  const again = await scan()
  expect(again.entry('alt.md')?.conflict).toBe('local')
  expect(
    await session.start({
      id: again.id,
      decisions: [
        { index: again.items.findIndex((item) => item.target === 'alt.md'), choice: 'overwrite', confirmed: false }
      ]
    })
  ).toEqual({ reason: 'denied' })
  expect(await readFile(join(project, '.git/index'))).toEqual(index)
  expect(await readFile(join(project, '.gitignore'), 'utf8')).toBe('*.bin\n')
}, 30000)
