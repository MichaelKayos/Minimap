import { it, expect, vi } from 'vitest'
import { mkdtemp, mkdir, readFile, writeFile, rm, realpath } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { absolutePath, entryPath } from '@src/shared/brands'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { copyTickets } from '@src/main/pull-requests/package-tickets'
import { fakeGit } from '@tests/fakes/git'

const path = entryPath('.scratch', 'sample', 'issues', '01-csv.md')
const text = '# CSV\r\n\r\n**Status:** ready-for-agent\r\n'
const hash = environmentFiles.hash.sha256OfText(text)
async function setup() {
  const folder = await realpath(await mkdtemp(join(tmpdir(), 'minimap-pr-package-')))
  const source = absolutePath(join(folder, 'source'))
  const target = absolutePath(join(folder, 'target'))
  await mkdir(join(source, '.scratch/sample/issues'), { recursive: true })
  await mkdir(target)
  await writeFile(join(source, path), text)
  const release = vi.fn()
  const git = fakeGit()
  git.workflow.currentBranch = async () => ({ value: 'feature/export' })
  git.nativeFolders.claimWriter = async () => ({ value: { dispose: release } })
  const available = new Map<string, string>([[path, hash]])
  const parts = { files: environmentFiles, git, packageTickets: async () => available }
  const copy = (paths: string[] = [path]) =>
    copyTickets(parts, source, target, { contextId: 'work', branch: 'feature/export', tickets: paths }, paths)
  return { git, available, source, target, release, copy, clear: () => rm(folder, { recursive: true, force: true }) }
}

it('kopiert nur ausgewählte neue Tickets in ihrer exakten Fassung und überschreibt niemals vorhandene Arbeit', async () => {
  const data = await setup()
  try {
    await writeFile(join(data.source, '.scratch/sample/issues/02-neu.md'), 'Weiteres Ticket')
    expect(await data.copy()).toBeUndefined()
    const target = join(data.target, path)
    expect(await readFile(target, 'utf8')).toBe(text)
    expect(await environmentFiles.readText(data.target, path)).toMatchObject({ version: hash })
    await expect(readFile(join(data.target, '.scratch/sample/issues/02-neu.md'))).rejects.toMatchObject({
      code: 'ENOENT'
    })
    expect(await data.copy()).toBeUndefined()
    await writeFile(target, 'Fremde Bearbeitung')
    expect(await data.copy()).toBe('conflict')
    expect(await readFile(target, 'utf8')).toBe('Fremde Bearbeitung')
    expect(data.release).toHaveBeenCalledTimes(3)
  } finally {
    await data.clear()
  }
})
it('verweigert fremde Verweise, geänderte Auswahl, andere Branches und laufende Schreiber', async () => {
  const data = await setup()
  try {
    expect(await data.copy(['../ausserhalb.md'])).toBe('invalid')
    expect(await data.copy(['.scratch/foreign/issues/02-fremd.md'])).toBe('stale')
    data.available.set(path, 'alt')
    expect(await data.copy()).toBe('stale')
    data.available.set(path, hash)
    data.git.workflow.currentBranch = async () => ({ value: 'feature/anders' })
    expect(await data.copy()).toBe('stale')
    data.git.nativeFolders.claimWriter = async () => ({ reason: 'busy' })
    expect(await data.copy()).toBe('busy')
    await expect(readFile(join(data.target, path))).rejects.toMatchObject({ code: 'ENOENT' })
  } finally {
    await data.clear()
  }
})
