import { describe, expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { shallowRef } from 'vue'
import { MAX_PROMPT } from '@src/shared/contract/values'
import { useNativeFork, type ForkServices } from '@src/renderer/src/composables/use-native-fork'
import { nativeSnapshot, type NativeSnapshot } from '@src/shared/sessions/native-session'

const snapshot = parse(nativeSnapshot, {
  sessionId: '027b2e9a-bffc-4d8c-89e2-10665685212b',
  providerId: 'fake',
  accountId: 'user',
  threadId: 'demo',
  phase: 'free',
  sequence: 5,
  lastRun: null
})
const branchId = 'f1d2c3b4-0000-4000-8000-000000000001' as NativeSnapshot['sessionId']
const files = [
  { entry: 'a.ts', version: 'a1', actions: ['revert'] },
  { entry: 'b.ts', version: 'b1', actions: ['revert'] },
  { entry: 'c.ts', version: 'c1', actions: [] }
]

type Mocked = { [K in keyof ForkServices]: ReturnType<typeof vi.fn> }

async function setup(overrides: Partial<Mocked> = {}) {
  const current = shallowRef(snapshot)
  const services: Mocked = {
    changes: vi.fn(async () => ({ value: { files } })),
    folders: vi.fn(async () => ({ value: [{ key: 'k', path: '/w', busy: false }] })),
    fork: vi.fn(async () => ({ value: { snapshot: { ...snapshot, sessionId: branchId } } })),
    apply: vi.fn(async () => ({ value: true })),
    overview: vi.fn(async () => ({ sessions: [{ id: branchId, kind: 'native' }] })),
    openSession: vi.fn(async () => undefined),
    close: vi.fn(),
    ...overrides
  }
  const fork = useNativeFork(
    { commandId: 'two', snapshot: () => current.value, title: () => 'Test', text: 'Entwurf' },
    services as unknown as ForkServices
  )
  await fork.load()
  return { fork, services, advance: () => (current.value = { ...snapshot, sequence: 6 }) }
}

describe('useNativeFork: Abzweigen und Dateien zurücksetzen (infrastructure/24)', () => {
  it('bietet nur Dateien an, die sich zurücksetzen lassen, und nur freie Ordner', async () => {
    const { fork } = await setup()
    expect(fork.files.value.map(({ entry }) => entry)).toEqual(['a.ts', 'b.ts'])
    expect(fork.folders.value).toEqual([{ key: 'k', path: '/w' }])
    expect(fork.loading.value).toBe(false)
  })

  it('legt die Session an, öffnet sie und schließt, ohne ungefragt zurückzusetzen', async () => {
    const { fork, services } = await setup()
    fork.choice.value = 'k'
    await fork.apply()
    expect(services.fork).toHaveBeenCalledWith(
      expect.objectContaining({ text: 'Entwurf', sequence: 5, commandId: 'two', folder: { key: 'k', path: '/w' } })
    )
    expect(services.apply).not.toHaveBeenCalled()
    expect(services.openSession).toHaveBeenCalledWith(expect.objectContaining({ id: branchId }))
    expect(services.close).toHaveBeenCalled()
    expect(fork.busy.value).toBe(false)
  })

  it('behält bei einem Teilerfolg die zurückgesetzten Dateien und setzt sie beim zweiten Versuch nicht noch einmal zurück', async () => {
    const { fork, services } = await setup()
    fork.branch.value = false
    fork.selected.value = ['a1', 'b1']
    services.apply.mockResolvedValueOnce({ value: true }).mockResolvedValueOnce({ reason: 'invalid-input' })
    await fork.apply()
    expect(fork.failure.value).toBe('conflict')
    expect(fork.restored.value).toEqual(['a1'])
    await fork.apply()
    expect(services.apply.mock.calls.map(([request]) => request.version)).toEqual(['a1', 'b1', 'b1'])
    expect(fork.restored.value).toEqual(['a1', 'b1'])
    expect(services.close).toHaveBeenCalled()
  })

  it('legt eine schon angelegte Session beim zweiten Versuch nicht noch einmal an', async () => {
    const { fork, services } = await setup()
    fork.selected.value = ['a1']
    services.apply.mockResolvedValueOnce({ reason: 'invalid-input' })
    await fork.apply()
    expect(fork.created.value).toBe(branchId)
    expect(fork.failure.value).toBe('conflict')
    await fork.apply()
    expect(services.fork).toHaveBeenCalledTimes(1)
    expect(services.openSession).toHaveBeenCalledTimes(1)
  })

  it('bildet Fehler ab: Ablehnung beim Anlegen failed, Ausnahme mit Dateien conflict, ohne failed, fehlende Session failed', async () => {
    const refused = await setup({ fork: vi.fn(async () => ({ reason: 'busy' })) })
    await refused.fork.apply()
    expect(refused.fork.failure.value).toBe('failed')

    const thrown = await setup({ fork: vi.fn(async () => Promise.reject(new Error('weg'))) })
    await thrown.fork.apply()
    expect(thrown.fork.failure.value).toBe('failed')
    thrown.fork.selected.value = ['a1']
    await thrown.fork.apply()
    expect(thrown.fork.failure.value).toBe('conflict')
    expect(thrown.fork.busy.value).toBe(false)

    const missing = await setup({ overview: vi.fn(async () => ({ sessions: [] })) })
    await missing.fork.apply()
    expect(missing.fork.failure.value).toBe('failed')
    expect(missing.services.close).not.toHaveBeenCalled()
  })

  it('meldet conflict, wenn sich die Änderungen des Turns nicht lesen lassen', async () => {
    const { fork } = await setup({ changes: vi.fn(async () => Promise.reject(new Error('weg'))) })
    expect(fork.failure.value).toBe('conflict')
    expect(fork.loading.value).toBe(false)
  })

  it('sperrt, wenn das Gespräch weiterging, der Entwurf zu lang oder leer ist oder ohne Abzweigung keine Datei gewählt ist', async () => {
    const { fork, services, advance } = await setup()
    expect(fork.disabled.value).toBe(false)
    fork.text.value = ' '
    expect(fork.disabled.value).toBe(true)
    fork.text.value = 'x'.repeat(MAX_PROMPT + 1)
    expect(fork.tooLong.value).toBe(true)
    fork.branch.value = false
    expect(fork.disabled.value).toBe(true)
    fork.selected.value = ['a1']
    expect(fork.disabled.value).toBe(false)
    advance()
    expect(fork.disabled.value).toBe(true)
    await fork.apply()
    expect(services.apply).not.toHaveBeenCalled()
  })
})
