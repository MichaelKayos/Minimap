import { expect, it, vi } from 'vitest'
import { inspectRepository } from '@src/main/git/git-requirement'
import { gitOutput } from '@tests/fakes/git-cli'
import type { GitFiles } from '@src/main/ports/git-files'

const ready = { state: 'ready', file: '/bin/git', version: '2.45.0' } as const
const files: GitFiles = {
  kind: async (path) => (path === '/project/.git' ? 'directory' : undefined),
  readText: async () => undefined
}

it('Ordner ohne Repository und Startseite brauchen keinen HEAD und ändern keine Dateien', async () => {
  const cli = { head: vi.fn() }
  expect((await inspectRepository(ready, '/plain', files, cli, 'posix')).repository).toBe('no-repo')
  expect((await inspectRepository(ready, undefined, files, cli, 'posix')).repository).toBe('unchecked')
  expect((await inspectRepository({ ...ready, state: 'too-old' }, '/project', files, cli, 'posix')).repository).toBe(
    'unchecked'
  )
  expect(cli.head).not.toHaveBeenCalled()
})

it.each([
  [0, '', 'ready'],
  [1, '', 'no-commits'],
  [128, 'fatal: detected dubious ownership in repository /private', 'untrusted'],
  [128, 'git config --global --add safe.directory /private', 'untrusted'],
  [128, 'fatal: unrelated', 'unavailable']
] as const)('HEAD mit Exit %i und %s meldet %s ohne Systemtext', async (exitCode, stderr, repository) => {
  const head = vi.fn(async () => ({ ...gitOutput('', exitCode), stderr }))
  expect(await inspectRepository(ready, '/project/src', files, { head }, 'posix')).toEqual({
    installation: ready,
    repository
  })
  expect(head).toHaveBeenCalledWith('/project')
})
