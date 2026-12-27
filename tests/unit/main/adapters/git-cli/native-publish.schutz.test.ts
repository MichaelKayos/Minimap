import { it, expect } from 'vitest'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { safeParse } from 'valibot'
import { gitRequest } from '@src/shared/sessions/native-git'
import { repository, sessionId } from './native-publish.testutil'

it(
  'beachtet Signaturpflicht und Hooks und schickt nur den bestätigten Commit an den gleichen Branch',
  { timeout: 60000 },
  async () => {
    const test = await repository()
    try {
      const { status, act, git, push } = test
      await git(['config', 'commit.gpgsign', 'true'])
      const initial = await status()
      expect(await act(initial.version, { action: 'commit', message: 'Test' })).toEqual({ reason: 'unsupported' })
      await git(['remote', 'add', 'origin', 'https://github.com/example/demo.git'])
      const current = await status()
      expect(current.repository).toBe('example/demo')
      expect(await act(initial.version, { action: 'push' })).toEqual({ reason: 'invalid-input' })
      await git(['config', 'core.hooksPath', '.hooks'])
      expect(await act(current.version, { action: 'push' })).toEqual({ reason: 'unsupported' })
      expect(push).not.toHaveBeenCalled()
      await git(['config', '--unset', 'core.hooksPath'])
      expect(await act(current.version, { action: 'push' })).toEqual({ value: { action: 'push' } })
      const args = push.mock.calls[0]?.[0]
      expect(args.at(-1)).toBe(current.head + ':refs/heads/feature/topic')
      expect(args).not.toContain('--force')
      expect(await act(current.version, { action: 'feedback' })).toEqual({ reason: 'signed-out' })
      await git(['remote', 'set-url', '--push', 'origin', 'https://github.com/other/demo.git'])
      expect((await status()).repository).toBeNull()
    } finally {
      await test.dispose()
    }
  }
)

it(
  'verweigert den Commit auch bei einem neuen Hook im Standardordner ohne core.hooksPath',
  { timeout: 60000 },
  async () => {
    const test = await repository()
    try {
      const { cwd, status, act, git, before } = test
      const state = await status()
      const hooks = join(cwd, '.git', 'hooks')
      await mkdir(hooks, { recursive: true })
      await writeFile(join(hooks, 'pre-commit'), '')
      expect(await act(state.version, { action: 'commit', message: 'Test' })).toEqual({ reason: 'unsupported' })
      expect(before.mock.calls.some(([args]) => args.includes('write-tree'))).toBe(false)
      expect((await git(['rev-parse', 'HEAD'])).stdout.trim()).toBe(state.head)
    } finally {
      await test.dispose()
    }
  }
)

it('akzeptiert weder Force noch fremde Ziel-URLs oder unbestätigte Aufträge', () => {
  const input = { sessionId, version: 'a'.repeat(64), base: 'main', confirmed: true, action: 'push' }
  expect(safeParse(gitRequest, input).success).toBe(true)
  for (const extra of [
    { confirmed: false },
    { force: true },
    { base: '--help' },
    { base: '../external' },
    { url: 'other' }
  ])
    expect(safeParse(gitRequest, { ...input, ...extra }).success).toBe(false)
})
