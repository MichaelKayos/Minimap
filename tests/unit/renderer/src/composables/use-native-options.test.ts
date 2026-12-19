import { defineComponent, h, ref } from 'vue'
import { describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { useNativeOptions, type OptionItem } from '@src/renderer/src/composables/use-native-options'
import type { NativeCapabilities } from '@src/shared/sessions/native-provider'
import type { NativeSnapshot } from '@src/shared/sessions/native-session'
import type { NativeDraft } from '@src/shared/contract/native'
import type { Draft } from '@src/renderer/src/sessions/native-queue'

const capabilities: NativeCapabilities = {
  version: '2.1.347',
  models: [{ id: 'default', efforts: [], defaultEffort: null }],
  profiles: ['read-only', 'approval', 'workspace', 'bypass'],
  features: {
    stream: 'confirmed',
    sandbox: 'confirmed',
    'file-approval': 'confirmed',
    'command-approval': 'confirmed',
    'workspace-write': 'confirmed',
    bypass: 'confirmed'
  }
}

function setup(providerId: string, offered = capabilities, extra: Partial<NativeSnapshot> = {}) {
  const options = ref<NativeDraft['options']>({ model: 'default', effort: null, profile: 'read-only' })
  let api!: ReturnType<typeof useNativeOptions>
  const Host = defineComponent({
    setup() {
      api = useNativeOptions(
        {
          capabilities: offered,
          snapshot: { phase: 'free', providerId, lastRun: null, ...extra } as NativeSnapshot,
          draft: {} as Draft,
          busy: false
        },
        options
      )
      return () => h('div')
    }
  })
  mountWithApp(Host, { language: 'de' })
  return { api, options }
}
const rows = (api: ReturnType<typeof useNativeOptions>): OptionItem[] => api.menu('access').items

describe('useNativeOptions: Profile ohne Einzelfreigabe', () => {
  it('zeigt für Claude Arbeitsordner ohne Shell und Ohne Rückfragen mit Warnung', () => {
    const { api } = setup('claude')
    const items = rows(api)
    expect(items.map((item) => item.key)).toEqual(['read-only', 'plan', 'approval', 'shell', 'workspace', 'bypass'])
    expect(items.find((item) => item.key === 'workspace')?.detail).toMatch(/Shell-Befehle bleiben gesperrt/)
    expect(items.find((item) => item.key === 'bypass')).toMatchObject({ label: 'Ohne Rückfragen' })
    expect(items.find((item) => item.key === 'bypass')?.detail).toMatch(/ohne jede Rückfrage/)
  })

  it('behält für Codex den bisherigen Hinweis zum Arbeitsordner', () => {
    const { api } = setup('codex')
    expect(rows(api).find((item) => item.key === 'workspace')?.detail).toMatch(/Befehle ausführen/)
  })

  it('übernimmt Ohne Rückfragen nur, wenn die Laufzeit es anbietet', () => {
    const offered = setup('claude')
    offered.api.choose('access', 'bypass')
    expect(offered.options.value.profile).toBe('bypass')
    const without = setup('claude', { ...capabilities, profiles: ['read-only', 'approval'] })
    without.api.choose('access', 'bypass')
    expect(without.options.value.profile).toBe('read-only')
    expect(rows(without.api).map((item) => item.key)).not.toContain('bypass')
  })
})

describe('useNativeOptions: festes Modell bei Ollama (G22)', () => {
  const two = { ...capabilities, models: [...capabilities.models, { id: 'other', efforts: [], defaultEffort: null }] }
  const config = { model: 'default', effort: null, profile: 'read-only' as const, cwd: '/arbeit' }
  const lastRun = { runId: 'r', config, result: { kind: 'completed' } } as NativeSnapshot['lastRun']

  it('sperrt die Wahl des Modells nach dem ersten Lauf, mit Hinweis, und behält das Modell', () => {
    const { api, options } = setup('ollama', two, { lastRun })
    expect(api.menu('selection')).toMatchObject({ locked: true, hint: expect.stringMatching(/neue Session/) })
    api.choose('selection', 'other')
    expect(options.value.model).toBe('default')
  })

  it('lässt das Modell vor dem ersten Lauf und bei anderen Anbietern wählen', () => {
    const before = setup('ollama', two)
    expect(before.api.menu('selection').locked).toBe(false)
    before.api.choose('selection', 'other')
    expect(before.options.value.model).toBe('other')
    const codex = setup('codex', two, { lastRun })
    expect(codex.api.menu('selection').locked).toBe(false)
  })
})
