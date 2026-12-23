/**
 * Gemeinsames der Tests von `SettingsProviderDefaults` (Anbieter › Vorgaben, app-rahmen/86): Einhängen mit einem
 * gespeicherten Stand und Antworten des Hauptprozesses, die Frist und die Zeilen.
 */
import { afterEach, beforeEach, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { targets, type ProviderPreferences } from '@src/shared/provider-settings'
import { providerTarget } from '@src/shared/sessions/provider-target'
import type { SettingValues } from '@src/shared/settings'
import { SAVE_DELAY_MS } from '@src/renderer/src/composables/use-save-soon'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import SettingsProviderDefaults from '@src/renderer/src/components/settings/SettingsProviderDefaults.vue'

const initial: ProviderPreferences = {
  primary: targets.background,
  folder: null,
  last: null,
  policy: null,
  file: null,
  remember: false,
  direct: false,
  disabled: []
}
const extra = parse(providerTarget, { instanceId: 'extra', kind: 'terminal' })

type Reply = { value: ProviderPreferences } | { reason: 'stale' | 'confirm-disable' | 'invalid-options' }

let unmount: (() => void) | undefined
/** Nur die Frist unecht; nach jedem Fall hängt der Abschnitt aus, wenn der Fall es nicht selbst tat. */
export function useProviderTimers(): void {
  beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }))
  afterEach(() => {
    unmount?.()
    unmount = undefined
    vi.useRealTimers()
  })
}

/** Der Fall hängt selbst aus. */
export function unmounted(wrapper: { unmount(): void }): void {
  wrapper.unmount()
  unmount = undefined
}

export async function setup(
  options: {
    stored?: Partial<ProviderPreferences>
    replies?: Reply[]
    language?: 'de' | 'en'
    choices?: (typeof extra)[]
    shortcuts?: SettingValues['providerActions']
  } = {}
) {
  const stored = { ...initial, ...options.stored }
  const replies = [...(options.replies ?? [])]
  const preferences = vi.fn(async () => ({ value: stored }))
  const savePreferences = vi.fn(
    async ({ expected: _expected, confirm: _confirm, ...input }: Record<string, unknown>) =>
      replies.shift() ?? { value: { ...initial, ...input, last: null, file: null } }
  )
  const pinia = createPinia()
  setActivePinia(pinia)
  const settings = useSettingsStore(pinia)
  settings.values = { ...settings.values, providerActions: options.shortcuts ?? {} }
  const mounted = mountWithApp(SettingsProviderDefaults, {
    pinia,
    attach: true,
    language: options.language ?? 'de',
    api: {
      providers: {
        preferences,
        targets: async () => options.choices ?? [...Object.values(targets), extra],
        savePreferences
      }
    }
  })
  unmount = () => mounted.wrapper.unmount()
  await flushPromises()
  return { ...mounted, preferences, savePreferences }
}

export type Wrapper = Awaited<ReturnType<typeof setup>>['wrapper']
/** Die Frist des Speicherns ablaufen lassen. */
export async function deadline(): Promise<void> {
  vi.advanceTimersByTime(SAVE_DELAY_MS)
  await flushPromises()
}
export const row = (wrapper: Wrapper, setting: string) => wrapper.get(`[data-setting="${setting}"]`)
export async function choose(wrapper: Wrapper, setting: string, text: string): Promise<void> {
  const select = row(wrapper, setting).get<HTMLSelectElement>('select')
  select.element.selectedIndex = select.findAll('option').findIndex((option) => option.text() === text)
  await select.trigger('change')
}
