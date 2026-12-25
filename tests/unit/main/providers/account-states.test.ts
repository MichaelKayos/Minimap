import { describe, expect, it, vi } from 'vitest'
import { createAccountStates } from '@src/main/providers'
import { FOLDER_ANSWER_MS } from '@src/shared/accounts/folder-answer'
import type { AccountLimit } from '@src/shared/provider-quota'

type Parts = Parameters<typeof createAccountStates>[0]

function setup(parts: Partial<Parts> = {}) {
  const ids = ['claude', 'claude:a', 'claude:b']
  const changed = vi.fn()
  const signIn = vi.fn<Parts['signIn']>(async () => 'signed-in')
  const kind = vi.fn<Parts['folders']['kind']>(async () => 'folder')
  const limits = new Map<string, AccountLimit>()
  const states = createAccountStates({
    ids: () => ids,
    accessOf: (id) => (ids.includes(id) ? { folder: '/k/' + id } : undefined),
    folders: { kind },
    signIn,
    limitOf: (id) => limits.get(id),
    changed,
    ...parts
  })
  return { ids, changed, signIn, kind, limits, states }
}

describe('Zustand der Konten (mehrere-konten/06)', () => {
  it('hat ungelesen keinen und liest ein Konto nach dem anderen, jedes gleich gemeldet', async () => {
    const waiting: ((state: 'signed-in' | 'signed-out') => void)[] = []
    const signIn = vi.fn<Parts['signIn']>(() => new Promise((resolve) => waiting.push(resolve)))
    const { states, changed } = setup({ signIn })
    expect(states.of('claude')).toBeUndefined()
    const done = states.check()
    await vi.waitFor(() => expect(waiting).toHaveLength(1))
    waiting[0]!('signed-in')
    await vi.waitFor(() => expect(waiting).toHaveLength(2))
    expect(changed).toHaveBeenCalledOnce()
    expect([states.of('claude'), states.of('claude:a')]).toEqual([{ kind: 'signed-in' }, undefined])
    waiting[1]!('signed-out')
    await vi.waitFor(() => expect(waiting).toHaveLength(3))
    waiting[2]!('signed-in')
    await done
    expect(states.of('claude:a')).toEqual({ kind: 'signed-out' })
    expect(signIn.mock.calls.flat()).toEqual(['claude', 'claude:a', 'claude:b'])
  })

  it('teilt eine noch wartende Prüfung und liest auf Wunsch nur ein Konto', async () => {
    const { states, signIn } = setup()
    await Promise.all([states.check(), states.check('claude:b')])
    expect(signIn).toHaveBeenCalledTimes(3)
    await states.check('claude:b')
    expect(signIn).toHaveBeenCalledTimes(4)
  })

  it('liest die übrigen Konten, wenn der Ordner eines Kontos nie antwortet', async () => {
    vi.useFakeTimers()
    try {
      const { states, kind, signIn } = setup()
      kind.mockImplementation((folder) =>
        folder === '/k/claude:a' ? new Promise(() => {}) : Promise.resolve('folder')
      )
      const done = states.check()
      await vi.advanceTimersByTimeAsync(FOLDER_ANSWER_MS)
      await done
      expect(states.of('claude:a')).toEqual({ kind: 'unreachable' })
      expect(states.of('claude:b')).toEqual({ kind: 'signed-in' })
      expect(signIn.mock.calls.flat()).toEqual(['claude', 'claude:b'])
    } finally {
      vi.useRealTimers()
    }
  })

  it('ohne lesbaren Ordner nicht erreichbar, ohne die CLI zu fragen; der erste darf noch fehlen', async () => {
    const { states, signIn, kind } = setup()
    kind.mockResolvedValue('missing')
    signIn.mockResolvedValue('signed-out')
    await states.check()
    expect(states.of('claude')).toEqual({ kind: 'signed-out' })
    expect(states.of('claude:a')).toEqual({ kind: 'unreachable' })
    expect(signIn).toHaveBeenCalledExactlyOnceWith('claude')
    kind.mockResolvedValue('failed')
    await states.check('claude')
    expect(states.of('claude')).toEqual({ kind: 'unreachable' })
  })

  it('nennt das Limit nur, solange das Konto nicht abgemeldet ist', async () => {
    const { states, signIn, limits } = setup()
    limits.set('claude:a', { until: 5 })
    expect(states.of('claude:a')).toEqual({ kind: 'limited', until: 5 })
    signIn.mockResolvedValue('signed-out')
    await states.check('claude:a')
    expect(states.of('claude:a')).toEqual({ kind: 'signed-out' })
  })

  it('vergisst den Zustand, wenn die CLI nicht mehr lesbar antwortet oder das Konto entfernt ist', async () => {
    const { states, signIn, ids } = setup()
    await states.check()
    signIn.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('weg'))
    await states.check('claude')
    await states.check('claude:a')
    expect([states.of('claude'), states.of('claude:a')]).toEqual([undefined, undefined])
    signIn.mockImplementationOnce(async () => {
      ids.pop()
      return 'signed-in'
    })
    await states.check('claude:b')
    expect(states.of('claude:b')).toBeUndefined()
  })
})
