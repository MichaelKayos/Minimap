import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import { useProviderDraft } from '@src/renderer/src/composables/use-provider-draft'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { targets, type ProviderPreferences } from '@src/shared/provider-settings'

const stored: ProviderPreferences = {
  primary: targets.background,
  folder: null,
  last: null,
  policy: null,
  file: null,
  remember: false,
  direct: true,
  disabled: []
}

type Reply = { value: ProviderPreferences } | { reason: 'stale' | 'confirm-disable' | 'invalid-options' }
type LoadReply = { value: ProviderPreferences } | { reason: 'storage' }

let unmount: (() => void) | undefined
afterEach(() => {
  unmount?.()
  unmount = undefined
})

/** Das Composable in einer Komponente; `preferences` und `savePreferences` der Fake-API steuern Laden und Speichern. */
async function draft(
  options: { stored?: Partial<ProviderPreferences>; replies?: Reply[]; load?: () => Promise<LoadReply> } = {}
) {
  const value = { ...stored, ...options.stored }
  const replies = [...(options.replies ?? [])]
  const preferences = vi.fn(options.load ?? (async (): Promise<LoadReply> => ({ value })))
  const savePreferences = vi.fn(
    async ({ expected: _expected, confirm: _confirm, ...input }: Record<string, unknown>) =>
      replies.shift() ?? { value: { ...stored, ...input, last: null, file: null } }
  )
  let result: ReturnType<typeof useProviderDraft> | undefined
  const Probe = defineComponent({
    setup() {
      result = useProviderDraft()
      return () => h('span')
    }
  })
  const { wrapper } = mountWithApp(Probe, {
    api: { providers: { preferences, savePreferences, targets: async () => Object.values(targets) } }
  })
  unmount = () => wrapper.unmount()
  await flushPromises()
  return { ...result!, preferences, savePreferences }
}

describe('useProviderDraft: Entwurf der Gruppe Anbieter (app-rahmen/76)', () => {
  it('legt den Entwurf ohne last und file an, ungesetzte Rechte gelten als erlaubt, expected ist der geladene Stand', async () => {
    const policy = { mode: 'read-only' } as unknown as NonNullable<ProviderPreferences['policy']>
    const { draft: entry } = await draft({ stored: { policy, last: targets.chat } })
    expect(entry.value).not.toHaveProperty('last')
    expect(entry.value).not.toHaveProperty('file')
    expect(entry.value?.policy).toMatchObject({ autonomous: true, handoffs: true })
    expect(entry.value?.expected).toMatchObject({ policy })
    expect(entry.value?.expected.policy).not.toHaveProperty('autonomous')
    expect(entry.value?.confirm).toBe(false)
  })

  it('scheitert das Laden, steht „failed“ und kein Entwurf', async () => {
    const { draft: entry, problem } = await draft({ load: async () => ({ reason: 'storage' }) })
    expect(entry.value).toBeUndefined()
    expect(problem.value).toBe('failed')
  })

  it('ein geworfener Fehler beim Laden zählt ebenso als „failed“', async () => {
    const { problem } = await draft({ load: () => Promise.reject(new Error('weg')) })
    expect(problem.value).toBe('failed')
  })

  it('Speichern ohne Abschalten schreibt sofort, legt den Entwurf neu an und meldet „Gespeichert“, bis sich etwas ändert', async () => {
    const { draft: entry, save, saved, savePreferences, confirming } = await draft()
    entry.value!.remember = true
    await save()
    expect(confirming.value).toBe(false)
    expect(savePreferences).toHaveBeenCalledOnce()
    expect(savePreferences.mock.calls[0]![0]).toMatchObject({ remember: true, confirm: false })
    expect(useSettingsStore().values.providerActions).toEqual({})
    expect(saved.value).toBe(true)
    expect(entry.value?.expected).toMatchObject({ remember: true })
    entry.value!.remember = false
    expect(saved.value).toBe(false)
  })

  it('schaltet der Entwurf direct oder eine Installation ab, fragt Speichern erst; bestätigt schreibt es mit confirm', async () => {
    const { draft: entry, save, confirming, savePreferences } = await draft()
    entry.value!.direct = false
    await save()
    expect(confirming.value).toBe(true)
    expect(savePreferences).not.toHaveBeenCalled()
    await save(true)
    expect(confirming.value).toBe(false)
    expect(savePreferences.mock.calls[0]![0]).toMatchObject({ direct: false, confirm: true })

    const second = await draft()
    second.draft.value!.disabled = [targets.chat.instanceId]
    await second.save()
    expect(second.confirming.value).toBe(true)
  })

  it('verlangt der Hauptprozess die Bestätigung (confirm-disable), steht dieselbe Rückfrage', async () => {
    const { save, confirming, problem } = await draft({ replies: [{ reason: 'confirm-disable' }] })
    await save()
    expect(confirming.value).toBe(true)
    expect(problem.value).toBeUndefined()
  })

  it.each([
    ['stale', 'stale'],
    ['invalid-options', 'invalid']
  ] as const)('der Grund %s wird zu „%s“; „Neu laden“ löscht ihn und lädt neu', async (reason, shown) => {
    const { save, problem, load, preferences, saved } = await draft({ replies: [{ reason }] })
    await save()
    expect(problem.value).toBe(shown)
    expect(saved.value).toBe(false)
    await load()
    expect(problem.value).toBeUndefined()
    expect(preferences).toHaveBeenCalledTimes(2)
  })

  it('ein geworfener Fehler beim Speichern zeigt „failed“ und gibt Speichern wieder frei', async () => {
    const { save, problem, saving, savePreferences } = await draft()
    savePreferences.mockRejectedValueOnce(new Error('weg'))
    await save()
    expect(problem.value).toBe('failed')
    expect(saving.value).toBe(false)
  })
})
