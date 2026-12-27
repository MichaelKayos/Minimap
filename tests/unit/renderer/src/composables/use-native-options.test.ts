import { defineComponent, h, reactive, ref } from 'vue'
import { describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { useNativeOptions, type OptionItem } from '@src/renderer/src/composables/use-native-options'
import type { NativeCapabilities } from '@src/shared/sessions/native-provider'
import type { NativeSnapshot } from '@src/shared/sessions/native-session'
import type { NativeDraft } from '@src/shared/contract/native'
import type { Draft } from '@src/renderer/src/sessions/native-queue'
import type { SessionId } from '@src/shared/brands'
import { useNativeChatStore } from '@src/renderer/src/stores/native-chat'

const capabilities: NativeCapabilities = {
  version: '2.1.347',
  models: [{ id: 'default', efforts: [], defaultEffort: null }],
  profiles: ['read-only', 'approval', 'workspace', 'full'],
  features: {
    stream: 'confirmed',
    sandbox: 'confirmed',
    'file-approval': 'confirmed',
    'command-approval': 'confirmed',
    'workspace-write': 'confirmed',
    bypass: 'confirmed'
  }
}

function source(providerId: string, offered: NativeCapabilities, extra: Partial<NativeSnapshot>, sessionId: string) {
  return {
    sessionId: sessionId as SessionId,
    capabilities: offered,
    snapshot: { phase: 'free', providerId, lastRun: null, ...extra } as NativeSnapshot,
    draft: {} as Draft,
    busy: false
  }
}

function setup(providerId: string, offered = capabilities, extra: Partial<NativeSnapshot> = {}) {
  const options = ref<NativeDraft['options']>({ model: 'default', effort: null, profile: 'read-only' })
  let api!: ReturnType<typeof useNativeOptions>
  const Host = defineComponent({
    setup() {
      api = useNativeOptions(source(providerId, offered, extra, 'sitzung-a'), options)
      return () => h('div')
    }
  })
  mountWithApp(Host, { language: 'de' })
  return { api, options }
}

/** Zwei Sessions in einer App: dieselbe Erinnerung an Bestätigungen, je Session eigene Optionen. */
function twoSessions(providerId = 'claude') {
  const first = ref<NativeDraft['options']>({ model: 'default', effort: null, profile: 'read-only' })
  const second = ref<NativeDraft['options']>({ model: 'default', effort: null, profile: 'read-only' })
  let a!: ReturnType<typeof useNativeOptions>
  let b!: ReturnType<typeof useNativeOptions>
  let chat!: ReturnType<typeof useNativeChatStore>
  const Host = defineComponent({
    setup() {
      a = useNativeOptions(source(providerId, capabilities, {}, 'sitzung-a'), first)
      b = useNativeOptions(source(providerId, capabilities, {}, 'sitzung-b'), second)
      chat = useNativeChatStore()
      return () => h('div')
    }
  })
  mountWithApp(Host, { language: 'de' })
  return { a, b, first, second, chat }
}
const rows = (api: ReturnType<typeof useNativeOptions>): OptionItem[] => api.menu('access').items

describe('useNativeOptions: Profile ohne Einzelfreigabe', () => {
  it('zeigt für Claude Arbeitsordner ohne Shell und Ohne Rückfragen mit Warnung', () => {
    const { api } = setup('claude')
    const items = rows(api)
    expect(items.map((item) => item.key)).toEqual(['read-only', 'plan', 'approval', 'shell', 'workspace', 'full'])
    expect(items.find((item) => item.key === 'workspace')?.detail).toMatch(/Shell-Befehle bleiben gesperrt/)
    expect(items.find((item) => item.key === 'full')).toMatchObject({ label: 'Ohne Rückfragen' })
    expect(items.find((item) => item.key === 'full')?.detail).toMatch(/ohne jede Rückfrage/)
  })

  it('behält für Codex den bisherigen Hinweis zum Arbeitsordner', () => {
    const { api } = setup('codex')
    expect(rows(api).find((item) => item.key === 'workspace')?.detail).toMatch(/Befehle ausführen/)
  })

  it('übernimmt Ohne Rückfragen nur, wenn die Laufzeit es anbietet', () => {
    const offered = setup('claude')
    offered.api.choose('access', 'full')
    offered.api.confirmFull()
    expect(offered.options.value.profile).toBe('full')
    const without = setup('claude', { ...capabilities, profiles: ['read-only', 'approval'] })
    without.api.choose('access', 'full')
    expect(without.options.value.profile).toBe('read-only')
    expect(rows(without.api).map((item) => item.key)).not.toContain('full')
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

describe('useNativeOptions: Denken statt Aufwand bei Ollama (G20)', () => {
  const thinking = { ...capabilities, models: [{ id: 'default', efforts: ['high'], defaultEffort: null }] }

  it('nennt den Aufwand bei Ollama „Denken“ mit „aus“ und „an“, im Chip „Denken aus“', () => {
    const { api } = setup('ollama', thinking)
    expect(api.menu('effort')).toMatchObject({
      title: 'Denken',
      items: [
        { key: '', label: 'aus' },
        { key: 'high', label: 'an' }
      ]
    })
    expect(api.effortLabel.value).toBe('Denken aus')
    api.choose('effort', 'high')
    expect(api.effortLabel.value).toBe('Denken an')
  })

  it('behält bei anderen Anbietern Aufwand, Anbieterstandard und die Stufen', () => {
    const { api } = setup('codex', thinking)
    expect(api.menu('effort')).toMatchObject({
      title: 'Aufwand',
      items: [
        { key: '', label: 'Anbieterstandard' },
        { key: 'high', label: 'Hoch' }
      ]
    })
    expect(api.effortLabel.value).toBe('Standard')
  })
})

describe('useNativeOptions: Bestätigung von Ohne Rückfragen (cli-aufrufe/40, Q11)', () => {
  it('setzt das Profil erst nach der Bestätigung; bis dahin bleibt das vorige', () => {
    const { api, options } = setup('claude')
    api.choose('access', 'workspace')
    api.choose('access', 'full')
    expect(options.value.profile).toBe('workspace')
    expect(api.menu('access')).toMatchObject({ selected: 'workspace', pending: 'full' })
    expect(api.profileLabel.value).toBe('Arbeitsordner freigeben')
    api.confirmFull()
    expect(options.value.profile).toBe('full')
    expect(api.pending.value).toBeUndefined()
  })

  it('lässt beim Abbrechen das vorige Profil und auch das Planen', () => {
    const draft = { planning: true } as Draft
    const options = ref<NativeDraft['options']>({ model: 'default', effort: null, profile: 'read-only' })
    let api!: ReturnType<typeof useNativeOptions>
    const Host = defineComponent({
      setup() {
        api = useNativeOptions({ ...source('claude', capabilities, {}, 'sitzung-a'), draft }, options)
        return () => h('div')
      }
    })
    mountWithApp(Host, { language: 'de' })
    api.choose('access', 'full')
    api.cancelFull()
    expect(options.value.profile).toBe('read-only')
    expect(draft.planning).toBe(true)
    expect(api.menu('access')).toMatchObject({ selected: 'plan', pending: undefined })
  })

  it('verwirft die offene Bestätigung, wenn ein anderes Profil gewählt wird', () => {
    const { api, options } = setup('claude')
    api.choose('access', 'full')
    api.choose('access', 'workspace')
    expect(api.pending.value).toBeUndefined()
    api.confirmFull()
    expect(options.value.profile).toBe('workspace')
  })

  it('fragt einmal je Session: dieselbe Session nicht wieder, eine andere schon', () => {
    const { a, b, first, second } = twoSessions()
    a.choose('access', 'full')
    a.confirmFull()
    a.choose('access', 'read-only')
    a.choose('access', 'full')
    expect(first.value.profile).toBe('full')
    expect(a.pending.value).toBeUndefined()
    b.choose('access', 'full')
    expect(second.value.profile).toBe('read-only')
    expect(b.pending.value).toBe('full')
  })

  it('behält die Bestätigung, wenn der Entwurf vor dem Start an die neue Session geht', () => {
    const { a, chat } = twoSessions()
    a.choose('access', 'full')
    a.confirmFull()
    chat.handOver('sitzung-a' as SessionId, 'sitzung-b' as SessionId)
    expect(chat.fullConfirmed('sitzung-b' as SessionId)).toBe(true)
    expect(chat.fullConfirmed('sitzung-a' as SessionId)).toBe(false)
  })

  // Heute bietet nur Claude das Profil an; die Bestätigung hängt an der Kennung, nicht am Anbieter.
  it.each(['claude', 'codex', 'ollama'])('fragt bei %s nach, sobald die Fähigkeiten das Profil anbieten', (id) => {
    const { api, options } = setup(id)
    api.choose('access', 'full')
    expect(options.value.profile).toBe('read-only')
    expect(api.pending.value).toBe('full')
    api.confirmFull()
    expect(options.value.profile).toBe('full')
  })

  it('merkt die Session nicht, wenn die Bestätigung im gesperrten Zustand nichts setzt', () => {
    const options = ref<NativeDraft['options']>({ model: 'default', effort: null, profile: 'read-only' })
    const props = reactive(source('claude', capabilities, {}, 'sitzung-a'))
    let api!: ReturnType<typeof useNativeOptions>
    let chat!: ReturnType<typeof useNativeChatStore>
    const Host = defineComponent({
      setup() {
        api = useNativeOptions(props, options)
        chat = useNativeChatStore()
        return () => h('div')
      }
    })
    mountWithApp(Host, { language: 'de' })
    api.choose('access', 'full')
    props.busy = true
    api.confirmFull()
    expect(options.value.profile).toBe('read-only')
    expect(api.pending.value).toBeUndefined()
    expect(chat.fullConfirmed('sitzung-a' as SessionId)).toBe(false)
  })
})
