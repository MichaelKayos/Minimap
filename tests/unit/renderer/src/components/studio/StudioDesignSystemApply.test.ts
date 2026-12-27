import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { h, type Component } from 'vue'
import StudioDesignSystemApplyPreview from '@src/renderer/src/components/studio/StudioDesignSystemApplyPreview.vue'
import StudioDesignSystemBar from '@src/renderer/src/components/studio/StudioDesignSystemBar.vue'
import StudioDesignSystemChooseDialog from '@src/renderer/src/components/studio/StudioDesignSystemChooseDialog.vue'
import StudioDesignSystemPrototypes from '@src/renderer/src/components/studio/StudioDesignSystemPrototypes.vue'
import { useBrowserTabsStore } from '@src/renderer/src/stores/browser-tabs'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { useStudioDesignSystemApplyStore } from '@src/renderer/src/stores/studio-design-system-apply'
import { useStudioDesignSystemsStore } from '@src/renderer/src/stores/studio-design-systems'
import { useStudioHandoffsStore } from '@src/renderer/src/stores/studio-handoffs'
import { absolutePath } from '@src/shared/brands'
import { contract } from '@src/shared/contract'
import { emptyDesignSystems } from '@src/shared/studio/design-systems-model'
import { emptyHandoffs, type HandoffRecord } from '@src/shared/studio/handoff'
import type { StudioEntry } from '@src/shared/studio/model'
import { session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

type Editable = Extract<StudioEntry, { kind: 'editable' }>

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const portal = 'ds-01m9ka00000000000a'
const marketing = 'ds-01m9ka00000000000b'
const recordId = 'pr-01m9k000000000000a'
const rechnungen = 'pr-01m9k00000000000ca'
const angebote = 'pr-01m9k00000000000da'
const specimen = { kind: 'file', path: `.minimap/studio/design-systems/${portal}/preview.html` } as const

const prototype = (id: string, fields: Partial<Editable> = {}): Editable => ({
  kind: 'editable',
  file: `.minimap/studio/prototypes/${id}.json`,
  version: `v-${id}`,
  id,
  name: id,
  createdAt: '2026-12-18T09:00:00.000Z',
  source: { kind: 'file', path: `docs/${id}.html` },
  openNotes: 0,
  ...fields
})

const entries = (
  link: Editable['designSystem'] | null = { id: portal, guidanceHash: 'h1' },
  source: Editable['source'] = { kind: 'file', path: `docs/${rechnungen}.html` }
): StudioEntry[] => [
  prototype(recordId, {
    name: 'Kundenportal',
    source: specimen,
    prototypeKind: 'design-system',
    designSystem: { id: portal, guidanceHash: null }
  }),
  prototype(rechnungen, { name: 'Rechnungen', source, session: sid('s-1'), ...(link && { designSystem: link }) }),
  prototype(angebote, { name: 'Angebote', designSystem: { id: portal, guidanceHash: null } })
]

const applyRecord = (state: HandoffRecord['state']): HandoffRecord => ({
  id: 'ho-01m9k10000000000aa',
  prototype: rechnungen,
  session: sid('s-1'),
  notes: [],
  state,
  path: '.minimap/studio/handoffs/ho-01m9k10000000000aa.md',
  where: 'window',
  updatedAt: '2026-12-18T10:00:00.000Z',
  apply: { designSystem: portal, guidanceHash: 'h2' }
})

interface Setup {
  open?: string
  link?: Editable['designSystem'] | null
  status?: 'free' | 'running' | 'ended'
  handoffs?: HandoffRecord[]
  source?: Editable['source']
  tokensWaiting?: string[]
}

async function mountOn(component: Component, setup: Setup = {}) {
  const { open = rechnungen, link, status = 'free', handoffs = [], source, tokensWaiting = [] } = setup
  const { wrapper, api } = mountWithApp(component, { attach: true })
  mounted = wrapper
  api.browser.restore.mockResolvedValue({ tabs: [], active: 0, draft: null })
  api.browser.openTab.mockResolvedValue({ documentEpoch: 1 })
  useSessionsStore().sessions = [session({ id: 's-1', title: 'Rechnungen bauen', status, location: 'app' })]
  const all = entries(link, source)
  useStudioStore().snapshot = { revision: 2, prototypes: all, problems: [], unset: [] }
  useStudioDesignSystemsStore().snapshot = {
    ...emptyDesignSystems(3),
    default: marketing,
    settingsVersion: 'v7',
    tokensWaiting,
    systems: [
      {
        id: portal,
        folder: `.minimap/studio/design-systems/${portal}`,
        name: 'Kundenportal',
        hasPreview: true,
        guidanceHash: 'h2'
      },
      {
        id: marketing,
        folder: `.minimap/studio/design-systems/${marketing}`,
        name: 'Marketing',
        hasPreview: true,
        guidanceHash: 'm1'
      }
    ]
  }
  useStudioHandoffsStore().snapshot = { ...emptyHandoffs(1), handoffs }
  const entry = all.find(({ id }) => id === open) as Editable
  await useBrowserTabsStore().openTab(entry.source!, { prototypeId: open })
  await flushPromises()
  return { wrapper, api }
}

const barAndPreview = { render: () => h('div', [h(StudioDesignSystemBar), h(StudioDesignSystemApplyPreview)]) }

describe('Leiste am Prototyp (design-systems/09, D11, D17)', () => {
  it('geändert mit Session: Name, „Wählen …“, „Designsystem geändert“, „Ignorieren“ und „Übernehmen“', async () => {
    const { wrapper } = await mountOn(StudioDesignSystemBar)
    expect(wrapper.find('.label').text()).toBe('Designsystem')
    expect(wrapper.find('[data-linked-name]').text()).toBe('Kundenportal')
    expect(wrapper.find('[data-choose]').text()).toBe('Wählen …')
    expect(wrapper.find('[data-state="changed"]').text()).toBe('Designsystem geändert')
    expect(wrapper.find('[data-action="ignore"]').text()).toBe('Ignorieren')
    expect(wrapper.find('[data-action="apply"]').text()).toBe('Übernehmen')
  })

  it('„Übernehmen“ ist ein gewöhnlicher Knopf: Hauptknopf bleibt der der Vorschau oder der Rückmeldungen', async () => {
    const { wrapper } = await mountOn(StudioDesignSystemBar)
    const apply = wrapper.find('[data-action="apply"]')
    expect(apply.classes()).toContain('button')
    expect(apply.classes()).not.toContain('primary')
    expect(wrapper.findAll('.button.primary')).toHaveLength(0)
  })

  it('ohne Session bleibt „geändert“ und bietet „Neue Session …“', async () => {
    const { wrapper } = await mountOn(StudioDesignSystemBar, { open: angebote })
    expect(wrapper.find('[data-state="changed"]').exists()).toBe(true)
    expect(wrapper.find('[data-action="apply"]').exists()).toBe(false)
    expect(wrapper.find('[data-action="new-session"]').text()).toBe('Neue Session …')
  })

  it('ohne Verknüpfung „Kein Designsystem“ mit „Wählen …“; aktuell ohne Wort', async () => {
    const { wrapper } = await mountOn(StudioDesignSystemBar, { link: null })
    expect(wrapper.find('[data-linked-name]').text()).toBe('Kein Designsystem')
    expect(wrapper.find('[data-state="changed"]').exists()).toBe(false)
    mounted!.unmount()
    const again = await mountOn(StudioDesignSystemBar, { link: { id: portal, guidanceHash: 'h2' } })
    expect(again.wrapper.find('[data-state="changed"]').exists()).toBe(false)
    expect(again.wrapper.find('[data-choose]').exists()).toBe(true)
  })

  it('Dev-URL: „Kein Designsystem“ mit „Wählen …“; verknüpft „Übernehmen“, nie „Tokens warten“ (D11)', async () => {
    const url = { kind: 'url', origin: 'http://localhost:5173', route: '/rechnungen' } as const
    const { wrapper } = await mountOn(StudioDesignSystemBar, { link: null, source: url })
    expect(wrapper.find('[data-linked-name]').text()).toBe('Kein Designsystem')
    expect(wrapper.find('[data-choose]').exists()).toBe(true)
    mounted!.unmount()
    const changed = await mountOn(StudioDesignSystemBar, { source: url })
    expect(changed.wrapper.find('[data-state="changed"]').exists()).toBe(true)
    expect(changed.wrapper.find('[data-action="apply"]').exists()).toBe(true)
    mounted!.unmount()
    const current = { id: portal, guidanceHash: 'h2' }
    const quiet = await mountOn(StudioDesignSystemBar, { source: url, link: current, tokensWaiting: [rechnungen] })
    expect(quiet.wrapper.find('[data-state="tokens-waiting"]').exists()).toBe(false)
  })

  it('Ignorieren: „Ignoriert · Rückgängig“; Rückgängig schreibt den Hash von vorher gegen den neuen Stand', async () => {
    const { wrapper, api } = await mountOn(StudioDesignSystemBar)
    api.answer(contract.studioDesignSystems.ignore, () => ({ ok: true, version: 'v-nach' }))
    api.answer(contract.studioDesignSystems.restoreHash, () => ({ ok: true, version: 'v-zurueck' }))
    await wrapper.find('[data-action="ignore"]').trigger('click')
    await flushPromises()
    expect(api.studioDesignSystems.ignore).toHaveBeenCalledWith({
      prototype: rechnungen,
      version: `v-${rechnungen}`,
      designSystem: portal
    })
    expect(wrapper.find('[data-state="ignored"]').text()).toBe('Ignoriert')
    await wrapper.find('[data-action="undo"]').trigger('click')
    await flushPromises()
    expect(api.studioDesignSystems.restoreHash).toHaveBeenCalledWith({
      prototype: rechnungen,
      version: 'v-nach',
      designSystem: portal,
      guidanceHash: 'h1'
    })
    expect(wrapper.find('[data-state="ignored"]').exists()).toBe(false)
  })

  it('Rückgängig gegen einen fremden Stand: Grund als Wort, „Ignoriert“ endet', async () => {
    const { wrapper, api } = await mountOn(StudioDesignSystemBar)
    api.answer(contract.studioDesignSystems.ignore, () => ({ ok: true, version: 'v-nach' }))
    api.answer(contract.studioDesignSystems.restoreHash, () => ({ reason: 'changed' }))
    await wrapper.find('[data-action="ignore"]').trigger('click')
    await flushPromises()
    await wrapper.find('[data-action="undo"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-problem]').text()).toBe('Prototyp inzwischen geändert')
    expect(wrapper.find('[data-state="ignored"]').exists()).toBe(false)
  })

  it('Rückgängig scheitert aus einem anderen Grund: Grund als Wort, „Rückgängig“ bleibt zum erneuten Versuch', async () => {
    const { wrapper, api } = await mountOn(StudioDesignSystemBar)
    api.answer(contract.studioDesignSystems.ignore, () => ({ ok: true, version: 'v-nach' }))
    api.answer(contract.studioDesignSystems.restoreHash, () => ({ reason: 'locked' }))
    await wrapper.find('[data-action="ignore"]').trigger('click')
    await flushPromises()
    await wrapper.find('[data-action="undo"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-problem]').text()).toBe('Nicht gespeichert')
    expect(wrapper.find('[data-state="ignored"]').exists()).toBe(true)
    api.answer(contract.studioDesignSystems.restoreHash, () => ({ ok: true, version: 'v-zurueck' }))
    await wrapper.find('[data-action="undo"]').trigger('click')
    await flushPromises()
    expect(api.studioDesignSystems.restoreHash).toHaveBeenCalledTimes(2)
    expect(wrapper.find('[data-state="ignored"]').exists()).toBe(false)
  })

  it('„Ignoriert“ gilt nur bis zum Verlassen des Tabs (D30)', async () => {
    const { wrapper, api } = await mountOn(StudioDesignSystemBar)
    api.answer(contract.studioDesignSystems.ignore, () => ({ ok: true, version: 'v-nach' }))
    await wrapper.find('[data-action="ignore"]').trigger('click')
    await flushPromises()
    expect(useStudioDesignSystemApplyStore().ignored).toBeDefined()
    await useBrowserTabsStore().openTab(specimen, { prototypeId: recordId })
    await flushPromises()
    expect(useStudioDesignSystemApplyStore().ignored).toBeUndefined()
  })

  it('wartender Auftrag: „Wartet“ mit „Zurückhalten“; gesendet: „Gesendet“', async () => {
    const { wrapper, api } = await mountOn(StudioDesignSystemBar, { handoffs: [applyRecord('waiting')] })
    api.answer(contract.studioHandoffs.hold, () => ({ ok: true, state: 'held' }))
    expect(wrapper.find('[data-state="waiting"]').text()).toBe('Wartet')
    await wrapper.find('[data-action="hold"]').trigger('click')
    await flushPromises()
    expect(api.studioHandoffs.hold).toHaveBeenCalledWith({ id: 'ho-01m9k10000000000aa' })
    mounted!.unmount()
    const sent = await mountOn(StudioDesignSystemBar, { handoffs: [applyRecord('sent')] })
    expect(sent.wrapper.find('[data-state="sent"]').text()).toBe('Gesendet')
  })
})

describe('Vorschau vor „Übernehmen“ (D27, N5)', () => {
  it('zeigt je Prototyp Session, Statuswort und Plan; ein Hauptknopf; erst er stellt zu', async () => {
    const { wrapper, api } = await mountOn(barAndPreview)
    api.answer(contract.studioHandoffs.apply, () => ({ ok: true, state: 'sent' }))
    await wrapper.find('[data-action="apply"]').trigger('click')
    const row = wrapper.find('[data-apply-row]')
    expect(row.attributes('data-plan')).toBe('send')
    expect(row.text()).toContain('senden')
    expect(row.text()).toContain('Rechnungen bauen')
    expect(wrapper.findAll('[data-apply-preview] .button.primary')).toHaveLength(1)
    expect(api.studioHandoffs.apply).not.toHaveBeenCalled()
    expect(wrapper.find('[data-state="changed"]').exists()).toBe(false)
    await wrapper.find('[data-apply-confirm]').trigger('click')
    await flushPromises()
    expect(api.studioHandoffs.apply).toHaveBeenCalledWith(
      expect.objectContaining({ prototype: rechnungen, session: sid('s-1') })
    )
    expect(wrapper.find('[data-apply-preview]').exists()).toBe(false)
  })

  it('Session läuft: einreihen; beendet: fortsetzen und senden', async () => {
    const { wrapper } = await mountOn(barAndPreview, { status: 'running' })
    await wrapper.find('[data-action="apply"]').trigger('click')
    expect(wrapper.find('[data-apply-row]').attributes('data-plan')).toBe('enqueue')
    mounted!.unmount()
    const ended = await mountOn(barAndPreview, { status: 'ended' })
    await ended.wrapper.find('[data-action="apply"]').trigger('click')
    expect(ended.wrapper.find('[data-apply-row]').text()).toContain('fortsetzen und senden')
  })
})

describe('„Prototypen (n)“ am Designsystem (D18, D27)', () => {
  it('„Auf alle übernehmen (n)“ zählt nur mit Session; danach die Ergebniszeile', async () => {
    const { wrapper, api } = await mountOn(StudioDesignSystemPrototypes, { open: recordId })
    api.answer(contract.studioHandoffs.apply, () => ({ ok: true, state: 'waiting' }))
    expect(wrapper.find('[data-apply-all]').text()).toBe('Auf alle übernehmen (1)')
    const withoutSession = wrapper.find(`[data-linked-prototype][data-id="${angebote}"]`)
    expect(withoutSession.find('[data-row-action="new-session"]').text()).toBe('Neue Session …')
    expect(wrapper.find(`[data-id="${rechnungen}"] [data-row-action="apply"]`).text()).toBe('Übernehmen')
    await wrapper.find('[data-apply-all]').trigger('click')
    expect(wrapper.findAll('[data-apply-row]')).toHaveLength(1)
    await wrapper.find('[data-apply-confirm]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-apply-result]').text()).toBe('1 wartet')
  })
})

describe('„Designsystem wählen“ (D11, D28)', () => {
  it('Standard zuerst, aktuelles vorgewählt und markiert; „Wählen“ erst nach einer Änderung', async () => {
    const { wrapper, api } = await mountOn({
      render: () => h(StudioDesignSystemChooseDialog, { prototype: rechnungen })
    })
    api.answer(contract.studioDesignSystems.choose, () => ({ ok: true, version: 'v2' }))
    const choices = wrapper.findAll('[data-choice]')
    expect(choices.map((one) => one.attributes('data-id'))).toEqual([marketing, portal, 'none'])
    const current = wrapper.find(`[data-choice][data-id="${portal}"]`)
    expect(current.find('[data-current]').text()).toBe('aktuell')
    expect((current.find('input').element as HTMLInputElement).checked).toBe(true)
    expect(wrapper.find('[data-choose-submit]').attributes('disabled')).toBeDefined()
    await wrapper.find(`[data-choice][data-id="none"] input`).setValue(true)
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(api.studioDesignSystems.choose).toHaveBeenCalledWith({
      prototype: rechnungen,
      version: `v-${rechnungen}`,
      designSystem: null
    })
  })
})

describe('Wechsel der Umgebung während einer Anfrage', () => {
  it('Wählen und Ignorieren, die nach dem Wechsel antworten, zeigen dort weder Grund noch „Ignoriert“', async () => {
    const { api } = await mountOn(StudioDesignSystemBar)
    useEnvironmentStore().environment = { name: 'hier', path: absolutePath('/hier') }
    let refuse!: (value: { reason: 'changed' }) => void
    let accept!: (value: { ok: true; version: string }) => void
    api.answer(contract.studioDesignSystems.choose, () => new Promise((resolve) => (refuse = resolve)))
    api.answer(contract.studioDesignSystems.ignore, () => new Promise((resolve) => (accept = resolve)))
    const store = useStudioDesignSystemApplyStore()
    const choosing = store.choose(rechnungen, marketing)
    await flushPromises()
    useEnvironmentStore().environment = { name: 'dort', path: absolutePath('/dort') }
    refuse({ reason: 'changed' })
    expect(await choosing).toBe(false)
    expect(store.problem).toBeUndefined()
    useEnvironmentStore().environment = { name: 'hier', path: absolutePath('/hier') }
    const ignoring = store.ignore(rechnungen)
    await flushPromises()
    useEnvironmentStore().environment = { name: 'dort', path: absolutePath('/dort') }
    accept({ ok: true, version: 'v-nach' })
    await ignoring
    expect(store.ignored).toBeUndefined()
    expect(store.pending).toBe(false)
  })
})
