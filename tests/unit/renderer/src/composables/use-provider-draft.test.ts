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

  it('schreibt eine Änderung, legt danach den Entwurf neu an und schreibt ohne neue Änderung nichts', async () => {
    const { draft: entry, save, changed, savePreferences, confirming } = await draft()
    expect(changed.value).toBe(false)
    await save()
    expect(savePreferences).not.toHaveBeenCalled()
    entry.value!.remember = true
    expect(changed.value).toBe(true)
    await save()
    expect(confirming.value).toBe(false)
    expect(savePreferences).toHaveBeenCalledOnce()
    expect(savePreferences.mock.calls[0]![0]).toMatchObject({ remember: true, confirm: false })
    expect(useSettingsStore().values.providerActions).toEqual({})
    expect(changed.value).toBe(false)
    expect(entry.value?.expected).toMatchObject({ remember: true })
    await save()
    expect(savePreferences).toHaveBeenCalledOnce()
  })

  it('schaltet der Entwurf eine Installation ab, fragt Speichern erst; bestätigt schreibt es mit confirm', async () => {
    const { draft: entry, save, confirming, savePreferences } = await draft()
    entry.value!.disabled = [targets.chat.instanceId]
    await save()
    expect(confirming.value).toBe(true)
    expect(savePreferences).not.toHaveBeenCalled()
    await save(true)
    expect(confirming.value).toBe(false)
    expect(savePreferences.mock.calls[0]![0]).toMatchObject({ disabled: [targets.chat.instanceId], confirm: true })
  })

  it('verlangt der Hauptprozess die Bestätigung (confirm-disable), steht dieselbe Rückfrage', async () => {
    const { draft: entry, save, confirming, problem } = await draft({ replies: [{ reason: 'confirm-disable' }] })
    entry.value!.remember = true
    await save()
    expect(confirming.value).toBe(true)
    expect(problem.value).toBeUndefined()
  })

  it.each([
    ['stale', 'stale'],
    ['invalid-options', 'invalid']
  ] as const)('der Grund %s wird zu „%s“; „Neu laden“ löscht ihn und lädt neu', async (reason, shown) => {
    const { draft: entry, save, problem, load, preferences, changed } = await draft({ replies: [{ reason }] })
    entry.value!.remember = true
    await save()
    expect(problem.value).toBe(shown)
    expect(changed.value).toBe(true)
    await load()
    expect(problem.value).toBeUndefined()
    expect(preferences).toHaveBeenCalledTimes(2)
  })

  it('ein geworfener Fehler beim Speichern zeigt „failed“ und gibt Speichern wieder frei', async () => {
    const { draft: entry, save, problem, saving, savePreferences } = await draft()
    savePreferences.mockRejectedValueOnce(new Error('weg'))
    entry.value!.remember = true
    await save()
    expect(problem.value).toBe('failed')
    expect(saving.value).toBe(false)
  })
})

describe('useProviderDraft: eine Änderung während des Schreibens (app-rahmen/86, Entscheidung 4)', () => {
  /** Hält das nächste Schreiben an, bis `finish` es freigibt. */
  function hold(savePreferences: Awaited<ReturnType<typeof draft>>['savePreferences']) {
    const reply = savePreferences.getMockImplementation()!
    let finish = () => {}
    savePreferences.mockImplementationOnce(async (input) => {
      await new Promise<void>((resolve) => (finish = resolve))
      return reply(input)
    })
    return () => finish()
  }

  it('bleibt im Entwurf und wird danach mit dem neuen gespeicherten Stand als expected geschrieben', async () => {
    const { draft: entry, save, savePreferences, changed, saving } = await draft()
    const finish = hold(savePreferences)
    entry.value!.remember = true
    const first = save()
    await flushPromises()
    expect(saving.value).toBe(true)
    entry.value!.folder = targets.chat
    // Ein Schreiben läuft: Dieses wartet auf es und das, was ihm folgt.
    const second = save()
    await flushPromises()
    expect(savePreferences).toHaveBeenCalledOnce()
    finish()
    await Promise.all([first, second])
    expect(savePreferences).toHaveBeenCalledTimes(2)
    expect(savePreferences.mock.calls[1]![0]).toMatchObject({
      remember: true,
      folder: targets.chat,
      expected: expect.objectContaining({ remember: true, folder: null })
    })
    expect(entry.value?.folder).toEqual(targets.chat)
    expect(entry.value?.expected).toMatchObject({ folder: targets.chat })
    expect(changed.value).toBe(false)
  })

  it('auch wenn der Abschnitt während des Schreibens ausgehängt wird', async () => {
    const { draft: entry, save, savePreferences } = await draft()
    const finish = hold(savePreferences)
    entry.value!.remember = true
    const first = save()
    await flushPromises()
    entry.value!.folder = targets.chat
    const second = save()
    unmount?.()
    unmount = undefined
    finish()
    await Promise.all([first, second])
    expect(savePreferences).toHaveBeenCalledTimes(2)
    expect(savePreferences.mock.calls[1]![0]).toMatchObject({ remember: true, folder: targets.chat })
  })

  it('schaltet die Änderung während des Schreibens etwas ab, fragt der Entwurf statt zu schreiben', async () => {
    const { draft: entry, save, savePreferences, confirming } = await draft()
    const finish = hold(savePreferences)
    entry.value!.remember = true
    const first = save()
    await flushPromises()
    entry.value!.disabled.push(targets.chat.instanceId)
    const second = save()
    finish()
    await Promise.all([first, second])
    expect(savePreferences).toHaveBeenCalledOnce()
    expect(confirming.value).toBe(true)
    expect(entry.value?.disabled).toEqual([targets.chat.instanceId])
  })
})
