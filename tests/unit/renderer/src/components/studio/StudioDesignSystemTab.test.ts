import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Component } from 'vue'
import StudioDesignSystemBar from '@src/renderer/src/components/studio/StudioDesignSystemBar.vue'
import StudioDesignSystemColumn from '@src/renderer/src/components/studio/StudioDesignSystemColumn.vue'
import StudioSidebarTabs from '@src/renderer/src/components/studio/StudioSidebarTabs.vue'
import StudioSpecimenMissing from '@src/renderer/src/components/studio/StudioSpecimenMissing.vue'
import { useBrowserTabsStore } from '@src/renderer/src/stores/browser-tabs'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { useStudioDesignSystemTabStore } from '@src/renderer/src/stores/studio-design-system-tab'
import { useStudioDesignSystemsStore } from '@src/renderer/src/stores/studio-design-systems'
import { useStudioNotesStore } from '@src/renderer/src/stores/studio-notes'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { contract } from '@src/shared/contract'
import { emptyDesignSystems, type DesignSystemEntry } from '@src/shared/studio/design-systems-model'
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
const recordId = 'pr-01m9k000000000000a'
const preview = { kind: 'file', path: `.minimap/studio/design-systems/${portal}/preview.html` } as const

const prototype = (id: string, fields: Partial<Editable> = {}): Editable => ({
  kind: 'editable',
  file: `.minimap/studio/prototypes/${id}.json`,
  version: 'v1',
  id,
  name: id,
  createdAt: '2026-12-18T09:00:00.000Z',
  source: { kind: 'file', path: `docs/${id}.html` },
  openNotes: 0,
  ...fields
})

const record = (fields: Partial<Editable> = {}) =>
  prototype(recordId, {
    name: 'Kundenportal',
    source: preview,
    prototypeKind: 'design-system',
    designSystem: { id: portal, guidanceHash: null },
    ...fields
  })

const linked = (id: string, name: string, hash: string | null, fields: Partial<Editable> = {}) =>
  prototype(id, { name, designSystem: { id: portal, guidanceHash: hash }, ...fields })

const prototypes = (): StudioEntry[] => [
  record(),
  linked('pr-01m9k00000000000ba', 'Dashboard', 'h2'),
  linked('pr-01m9k00000000000ca', 'Rechnungen', 'h1', { session: sid('s-1') }),
  linked('pr-01m9k00000000000da', 'Angebote', null),
  linked('pr-01m9k00000000000ea', 'Zahlungen', 'h2')
]

interface Setup {
  system?: Partial<DesignSystemEntry>
  isDefault?: boolean
  entries?: StudioEntry[]
}

async function mountTab(component: Component, { system = {}, isDefault = false, entries = prototypes() }: Setup = {}) {
  const { wrapper, api } = mountWithApp(component, { attach: true })
  mounted = wrapper
  api.browser.restore.mockResolvedValue({ tabs: [], active: 0, draft: null })
  api.browser.openTab.mockResolvedValue({ documentEpoch: 1 })
  useSessionsStore().sessions = [session({ id: 's-1', title: 'Rechnungen bauen', status: 'needs-you' })]
  useStudioStore().snapshot = { revision: 2, prototypes: entries, problems: [], unset: [] }
  useStudioDesignSystemsStore().snapshot = {
    ...emptyDesignSystems(3),
    default: isDefault ? portal : null,
    settingsVersion: 'v7',
    systems: [
      {
        id: portal,
        folder: `.minimap/studio/design-systems/${portal}`,
        name: 'Kundenportal',
        hasPreview: true,
        guidanceHash: 'h2',
        ...system
      }
    ],
    tokensWaiting: ['pr-01m9k00000000000ea']
  }
  await useBrowserTabsStore().openTab(preview, { prototypeId: recordId })
  await flushPromises()
  return { wrapper, api }
}

describe('Leiste über der Musterseite (design-systems/07, D22, D33)', () => {
  it('zeigt Name, „Standard“, „n nicht übernommen“, „Tokens ungültig · Grund“ und „Im Worktree geändert · Name“', async () => {
    const { wrapper } = await mountTab(StudioDesignSystemBar, {
      isDefault: true,
      system: { invalid: 'missing-colors', worktree: 'portal-farben' }
    })
    expect(wrapper.find('.name').text()).toBe('Kundenportal')
    expect(wrapper.find('[data-default]').text()).toBe('Standard')
    expect(wrapper.find('[data-pending]').text()).toBe('2 nicht übernommen')
    expect(wrapper.find('[data-invalid]').text()).toBe('Tokens ungültig · DESIGN.md nennt keine Farben')
    expect(wrapper.find('[data-worktree]').text()).toBe('Im Worktree geändert · portal-farben')
    // Schon Standard: „Standard für neue Prototypen“ steht nicht da.
    expect(wrapper.find('[data-make-default]').exists()).toBe(false)
  })

  it('„DESIGN.md fehlt“ und „Neuere Fassung“ als ruhiges Wort, nicht „Tokens ungültig“ (D20)', async () => {
    const { wrapper } = await mountTab(StudioDesignSystemBar, { system: { invalid: 'missing-design' } })
    expect(wrapper.find('[data-invalid]').exists()).toBe(false)
    expect(wrapper.find('[data-calm]').text()).toBe('DESIGN.md fehlt')
    expect(wrapper.find('[data-calm]').classes()).not.toContain('problem')
    mounted!.unmount()
    const again = await mountTab(StudioDesignSystemBar, { system: { invalid: 'newer-version' } })
    expect(again.wrapper.find('[data-calm]').text()).toBe('Neuere Fassung')
  })

  it('ohne Befund nur Name und Aktionen; „Standard für neue Prototypen“ setzt über den Store', async () => {
    const entries = [record(), linked('pr-01m9k00000000000ba', 'Dashboard', 'h2')]
    const { wrapper, api } = await mountTab(StudioDesignSystemBar, { entries })
    api.answer(contract.studioDesignSystems.setDefault, () => ({ ok: true, version: 'v8' }))
    expect(wrapper.find('[data-default]').exists()).toBe(false)
    expect(wrapper.find('[data-pending]').exists()).toBe(false)
    expect(wrapper.find('[data-invalid]').exists()).toBe(false)
    expect(wrapper.find('[data-worktree]').exists()).toBe(false)
    await wrapper.find('[data-make-default]').trigger('click')
    await flushPromises()
    expect(api.studioDesignSystems.setDefault).toHaveBeenCalledWith({ id: portal, version: 'v7' })
  })

  it('„n nicht übernommen“ zeigt den Reiter „Prototypen“, in der Spalte und bei wenig Platz rechts', async () => {
    const { wrapper } = await mountTab(StudioDesignSystemBar)
    const store = useStudioDesignSystemTabStore()
    const notes = useStudioNotesStore()
    notes.columnClosed = true
    await wrapper.find('[data-pending]').trigger('click')
    expect(store.column).toBe('prototypes')
    expect(notes.columnClosed).toBe(false)
    expect(notes.sidebarTab).toBe('chat')
    useSidebarStore().windowWidth = 1030
    useSidebarStore().setCollapsed(true)
    useDrawerStore().revealRight()
    await useViewStore().navigate({ type: 'page', kind: 'studio' })
    store.column = 'notes'
    await wrapper.find('[data-pending]').trigger('click')
    expect(notes.sidebarTab).toBe('prototypes')
  })

  it('„DESIGN.md öffnen“ öffnet die eigene oder die verknüpfte Datei', async () => {
    const { wrapper } = await mountTab(StudioDesignSystemBar, { system: { linkedFile: 'docs/DESIGN.md' } })
    const show = vi.spyOn(useViewOpenStore(), 'showFile').mockResolvedValue(true as never)
    await wrapper.find('[data-open-design]').trigger('click')
    await flushPromises()
    expect(show).toHaveBeenCalledWith('docs/DESIGN.md', undefined)
  })
})

describe('Spalte neben der Musterseite (design-systems/07, D25)', () => {
  it('Reiter „Rückmeldungen (n)“ und „Prototypen (n)“; Pfeiltasten wechseln, nur der gewählte ist erreichbar', async () => {
    const { wrapper } = await mountTab(StudioDesignSystemColumn)
    const tabs = () => wrapper.findAll('[role="tab"]')
    expect(tabs().map((tab) => tab.text())).toEqual(['Rückmeldungen (0)', 'Prototypen (4)'])
    expect(tabs()[0]!.attributes('tabindex')).toBe('0')
    expect(tabs()[1]!.attributes('tabindex')).toBe('-1')
    await wrapper.find('[role="tablist"]').trigger('keydown', { key: 'ArrowRight' })
    expect(useStudioDesignSystemTabStore().column).toBe('prototypes')
    expect(document.activeElement).toBe(tabs()[1]!.element)
    expect(tabs()[1]!.attributes('aria-selected')).toBe('true')
    await wrapper.find('[role="tablist"]').trigger('keydown', { key: 'ArrowRight' })
    expect(useStudioDesignSystemTabStore().column).toBe('notes')
    await wrapper.find('[role="tablist"]').trigger('keydown', { key: 'ArrowLeft' })
    expect(useStudioDesignSystemTabStore().column).toBe('prototypes')
  })

  it('„Prototypen“ nach Zustand mit Wort, Session und Statuswort; ein Klick öffnet den Prototyp', async () => {
    const { wrapper, api } = await mountTab(StudioDesignSystemColumn)
    useStudioDesignSystemTabStore().column = 'prototypes'
    await flushPromises()
    const rows = wrapper.findAll('[data-linked-prototype]')
    expect(rows.map((row) => [row.find('.name').text(), row.find('[data-state]').text()])).toEqual([
      ['Angebote', 'Designsystem geändert'],
      ['Rechnungen', 'Designsystem geändert'],
      ['Zahlungen', 'Tokens warten'],
      ['Dashboard', 'Aktuell']
    ])
    expect(rows[1]!.find('.session-title').text()).toBe('Rechnungen bauen')
    expect(rows[1]!.find('.status-word').text()).not.toBe('')
    expect(rows[1]!.find('.status-dot').exists()).toBe(true)
    expect(rows[0]!.find('.session-title').text()).toBe('ohne Session')
    expect(rows[0]!.find('.status-dot').exists()).toBe(false)
    await rows[3]!.find('button.open').trigger('click')
    await flushPromises()
    expect(api.browser.openTab).toHaveBeenLastCalledWith(
      expect.objectContaining({ source: { kind: 'file', path: 'docs/pr-01m9k00000000000ba.html' } })
    )
  })

  it('ohne verknüpfte Prototypen das Wort dafür', async () => {
    const { wrapper } = await mountTab(StudioDesignSystemColumn, { entries: [record()] })
    useStudioDesignSystemTabStore().column = 'prototypes'
    await flushPromises()
    expect(wrapper.find('[data-design-system-prototypes]').text()).toBe('Keine verknüpften Prototypen')
  })
})

describe('Rechte Leiste am Designsystem bei 1030 px (N6, D25)', () => {
  it('drei Reiter „Chat“, „Rückmeldungen (n)“, „Prototypen (n)“; Pfeiltasten wechseln reihum', async () => {
    const { wrapper } = await mountTab(StudioSidebarTabs)
    useSidebarStore().windowWidth = 1030
    useSidebarStore().setCollapsed(true)
    useDrawerStore().revealRight()
    await useViewStore().navigate({ type: 'page', kind: 'studio' })
    await flushPromises()
    const tabs = wrapper.findAll('[role="tab"]')
    expect(tabs.map((tab) => tab.text())).toEqual(['Chat', 'Rückmeldungen (0)', 'Prototypen (4)'])
    const list = wrapper.find('[role="tablist"]')
    await list.trigger('keydown', { key: 'ArrowLeft' })
    expect(useStudioNotesStore().sidebarTab).toBe('prototypes')
    expect(wrapper.find('[data-design-system-prototypes]').exists()).toBe(true)
    expect(useStudioDesignSystemTabStore().column).toBe('prototypes')
    await list.trigger('keydown', { key: 'ArrowRight' })
    expect(useStudioNotesStore().sidebarTab).toBe('chat')
    expect(wrapper.find('[data-design-system-prototypes]').exists()).toBe(false)
  })

  it('an einem Tab ohne Designsystem gibt es „Prototypen“ nicht; der Reiter fällt auf „Rückmeldungen“ zurück', async () => {
    const { wrapper } = await mountTab(StudioSidebarTabs)
    useSidebarStore().windowWidth = 1030
    useSidebarStore().setCollapsed(true)
    useDrawerStore().revealRight()
    await useViewStore().navigate({ type: 'page', kind: 'studio' })
    useStudioNotesStore().sidebarTab = 'prototypes'
    await useBrowserTabsStore().openTab(
      { kind: 'file', path: 'docs/pr-01m9k00000000000ba.html' },
      {
        prototypeId: 'pr-01m9k00000000000ba'
      }
    )
    await flushPromises()
    expect(wrapper.findAll('[role="tab"]').map((tab) => tab.text())).toEqual(['Chat', 'Rückmeldungen (0)'])
    expect(useStudioNotesStore().sidebarTab).toBe('notes')
  })
})

describe('Musterseite fehlt (design-systems/07, D29)', () => {
  it('ohne preview.html und ohne Session: „Session starten …“ öffnet nur den Dialog „Neue Session“', async () => {
    const { wrapper } = await mountTab(StudioSpecimenMissing, { system: { hasPreview: false } })
    const store = useStudioDesignSystemTabStore()
    expect(store.missing(true)).toBe(true)
    expect(wrapper.find('h2').text()).toBe('Musterseite fehlt')
    await wrapper.find('[data-start-session]').trigger('click')
    const folder = `.minimap/studio/design-systems/${portal}`
    expect(useDialogsStore().open).toMatchObject({
      kind: 'new-session',
      preset: { name: 'Kundenportal', prototype: recordId, expectedSession: null }
    })
    const preset = (useDialogsStore().open as { preset: { prompt: string; createPrototype?: boolean } }).preset
    expect(preset.prompt).toContain(`${folder}/preview.html aus ${folder}/DESIGN.md`)
    expect(preset.prompt).toContain('nur mit --ds-*-Variablen')
    expect(preset.createPrototype).toBeUndefined()
  })

  it('ohne DESIGN.md bittet der Startauftrag, sie zuerst zu schreiben (D21)', async () => {
    const system = { hasPreview: false, invalid: 'missing-design' as const }
    const { wrapper } = await mountTab(StudioSpecimenMissing, { system })
    await wrapper.find('[data-start-session]').trigger('click')
    const preset = (useDialogsStore().open as { preset: { prompt: string } }).preset
    expect(preset.prompt).toContain(`zuerst .minimap/studio/design-systems/${portal}/DESIGN.md`)
  })

  it('mit Session kein Knopf; die Seite zeigt sich, sobald sie im Worktree lädt (S12)', async () => {
    const entries = [record({ session: sid('s-1') })]
    const { wrapper } = await mountTab(StudioSpecimenMissing, { system: { hasPreview: false }, entries })
    const store = useStudioDesignSystemTabStore()
    expect(wrapper.find('[data-start-session]').exists()).toBe(false)
    expect(store.missing(true)).toBe(false)
    expect(store.missing(false)).toBe(true)
  })

  it('mit preview.html steht die Seite', async () => {
    await mountTab(StudioSpecimenMissing)
    expect(useStudioDesignSystemTabStore().missing(false)).toBe(false)
  })
})
