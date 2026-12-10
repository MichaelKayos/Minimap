import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { nodeGitFiles } from '../../../../../src/main/adapters/node-files/git-files'

describe('nodeGitFiles.copyFile: die Datei des Tickets in einen Worktree (worktree-management/04)', () => {
  let root: string
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'minimap-git-files-'))
  })
  afterEach(() => rm(root, { recursive: true, force: true }))

  it('legt fehlende Ordner an und ersetzt eine vorhandene Datei', async () => {
    const from = join(root, 'ticket.md')
    const to = join(root, 'wt', '.scratch', 'f', 'issues', 'ticket.md')
    await writeFile(from, 'neu')
    expect(await nodeGitFiles.copyFile(from, to)).toBe(true)
    await writeFile(from, 'neuer')
    expect(await nodeGitFiles.copyFile(from, to)).toBe(true)
    expect(await readFile(to, 'utf8')).toBe('neuer')
  })

  it('ohne Quelle: false, keine Ausnahme', async () => {
    expect(await nodeGitFiles.copyFile(join(root, 'fehlt.md'), join(root, 'x.md'))).toBe(false)
  })
})
