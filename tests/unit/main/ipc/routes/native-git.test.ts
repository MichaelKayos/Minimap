import { it, expect, vi } from 'vitest'
import { parse } from 'valibot'
import { native } from '@src/shared/contract/native'
import { gitStatus } from '@src/shared/sessions/native-git'
import { permitsProvider } from '@src/shared/sessions/provider-policy'
import type { NativeIndex } from '@src/main/ports/native-index'
import { setup } from './native-harness'

it.each(['claude', 'fake'])(
  'schützt Git-Änderungen in %s und erlaubt den Vergleich vor dem ersten Auftrag',
  async (id) => {
    const view = parse(gitStatus, {
      cwd: '/root',
      branch: 'feature',
      head: '1'.repeat(40),
      version: 'c'.repeat(64),
      staged: ['src/test.ts'],
      repository: 'example/repo',
      bases: ['main'],
      base: 'main',
      remoteBase: true,
      comparison: null,
      subject: 'Feature'
    })
    const publish = {
      status: vi.fn().mockResolvedValue({ value: view }),
      act: vi.fn().mockResolvedValue({ value: { action: 'push' } })
    }
    const index: NativeIndex = { publish, apply: vi.fn(), clean: vi.fn(), list: vi.fn(), read: vi.fn() }
    const policy = { trusted: true, readOnly: true, models: ['example'] }
    const { call, a, b } = setup('complete', undefined, (_, use) => !!permitsProvider(policy, use), undefined, index)
    const started = await call(native.open, id, a)
    if ('reason' in started) throw Error(started.reason)
    const sessionId = started.value.snapshot.sessionId
    await call(native.snapshot, sessionId, a)
    await call(native.snapshot, sessionId, b)
    const base = { sessionId, base: 'main', confirmed: true, version: view.version } as const
    const push = { ...base, action: 'push' } as const
    expect(await call(native.gitStatus, { sessionId, base: 'main' }, a)).toEqual({ value: view })
    for (const request of [
      push,
      { ...base, action: 'commit', message: 'Test' },
      { ...base, action: 'create', title: 'Test', body: '' }
    ] as const)
      expect(await call(native.gitAction, request, a)).toEqual({ reason: 'permission-required' })
    expect(
      await call(
        native.changeFile,
        { sessionId, scope: 'worktree', entry: 'example.txt', version: 'id', action: 'stage' },
        a
      )
    ).toEqual({ reason: 'permission-required' })
    expect(publish.act).not.toHaveBeenCalled()
    policy.readOnly = false
    expect(await call(native.gitAction, push, b)).toEqual({ reason: 'busy' })
    expect(await call(native.gitAction, push, a)).toEqual({ value: { action: 'push' } })
    expect(publish.act).toHaveBeenCalledTimes(1)
    policy.trusted = false
    expect(await call(native.gitAction, push, a)).toEqual({ reason: 'permission-required' })
    expect(publish.act).toHaveBeenCalledTimes(1)
  }
)
