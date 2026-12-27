import { createGitHubClient } from '@src/main/adapters/github-cli'
import { it, expect, vi } from 'vitest'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { nativeIndex } from '@src/main/adapters/git-cli/native-index'
import { absolutePath, entryPath } from '@src/shared/brands'

it('ändert nur den Index im temporären Projekt und prüft vorher den alten Inhalt', { timeout: 60000 }, async () => {
  const cwd = absolutePath(await mkdtemp(join(tmpdir(), 'index-test-')))
  const path = entryPath('test [1].txt')
  const git = async (args: readonly string[]) => promisify(execFile)('git', args, { cwd, windowsHide: true })
  const adapter = nativeIndex(
    {
      async runGit(args) {
        try {
          return { ...(await git(args)), exitCode: 0 }
        } catch {
          return { reason: 'failed' }
        }
      }
    },
    createGitHubClient(async () => undefined)
  )
  try {
    await git(['init', '--quiet'])
    await git(['config', 'core.autocrlf', 'false'])
    const file = join(cwd, path)
    await writeFile(file, 'Vorher\n')
    expect(await adapter.clean(cwd, path, 'Vorher\n')).toBe('Vorher\n')
    expect(await adapter.clean(cwd, path, 'veraltet')).toBeUndefined()
    expect(await adapter.list(cwd)).toEqual({
      partial: false,
      files: [{ entry: path, added: true, deleted: false, staged: false }]
    })
    expect(await adapter.apply(cwd, path, null, 'Vorher\n')).toBe(true)
    await git([
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@example.invalid',
      '-c',
      'commit.gpgsign=false',
      '-c',
      'core.hooksPath=',
      'commit',
      '-qm',
      'Test'
    ])
    await writeFile(file, 'Änderung\nManuell')
    expect(await adapter.read(cwd, path, 'head')).toBe('Vorher\n')
    expect(await adapter.apply(cwd, path, 'falsch', 'Test')).toBe(false)
    expect(await adapter.apply(cwd, path, 'Vorher\n', 'Änderung\n')).toBe(true)
    expect((await adapter.list(cwd))?.files.map((item) => item.staged)).toEqual([true, false])
    expect(await adapter.read(cwd, path, 'index')).toBe('Änderung\n')
    expect(await adapter.apply(cwd, path, 'Änderung\n', 'Vorher\n')).toBe(true)
    expect(await adapter.apply(cwd, path, 'Vorher\n', null)).toBe(true)
    expect(await readFile(file, 'utf8')).toBe('Änderung\nManuell')
    await git(['config', 'core.autocrlf', 'true'])
    await writeFile(file, 'Test\r\n')
    expect(await adapter.clean(cwd, path, 'Test\r\n')).toBe('Test\n')
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})
it('sperrt verschachtelte Projekte und erkennt Konflikte und unlesbare Inhalte', async () => {
  const runGit = vi.fn().mockResolvedValue({ stdout: '', exitCode: 0 })
  const git = nativeIndex(
    { runGit },
    createGitHubClient(async () => undefined)
  )
  const cwd = absolutePath('/test')
  runGit.mockResolvedValueOnce({ exitCode: 0, stdout: 'sub/\n' })
  expect(await git.list(cwd)).toBeUndefined()
  runGit
    .mockResolvedValueOnce({ exitCode: 0, stdout: '\n' })
    .mockResolvedValueOnce({ exitCode: 0, stdout: 'UU file\0 M a\0D  b\0?? ../bad\0' })
  expect(await git.list(cwd)).toMatchObject({
    partial: true,
    files: [
      { entry: 'a', staged: false },
      { entry: 'b', staged: true, deleted: true }
    ]
  })
  runGit.mockResolvedValueOnce({ exitCode: 0, stdout: '120000 blob ' + '1'.repeat(40) + '\tlink\0' })
  expect(await git.read(cwd, entryPath('link'), 'head')).toBeUndefined()
  expect(await git.apply(cwd, entryPath('.git', 'config'), null, 'a')).toBe(false)
})
