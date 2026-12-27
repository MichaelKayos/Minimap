import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import StudioDesignSystems from '@src/renderer/src/components/studio/StudioDesignSystems.vue'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { useStudioDesignSystemsStore } from '@src/renderer/src/stores/studio-design-systems'
import { absolutePath } from '@src/shared/brands'
import { contract } from '@src/shared/contract'
import { emptyDesignSystems, type DesignSystemsSnapshot } from '@src/shared/studio/design-systems-model'
import type { StudioEntry } from '@src/shared/studio/model'
import { session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const ds = (n: number) => `ds-01m9ka00000000000${String.fromCharCode(97 + n)}`
const record = (n: number, fields: Partial<StudioEntry> = {}): StudioEntry =>
  ({
    kind: 'editable',
    file: `.minimap/studio/prototypes/pr-01m9k00000000000${String.fromCharCode(97 + n)}a.json`,
    version: 'v1',
    id: `pr-01m9k00000000000${String.fromCharCode(97 + n)}a`,
    name: `Datei ${n}`,
    createdAt: '2026-12-18T09:00:00.000Z',
    source: { kind: 'file', path: `.minimap/studio/design-systems/${ds(n)}/preview.html` },
    prototypeKind: 'design-system',
    designSystem: { id: ds(n), guidanceHash: null },
    openNotes: 0,
    ...fields
  }) as StudioEntry

const names = ['Kundenportal', 'Admin', 'Marketing', 'Bericht', 'Chat', 'Doku', 'Editor', 'Formular']

function snapshot(count: number, fields: Partial<DesignSystemsSnapshot> = {}): DesignSystemsSnapshot {
  return {
    ...emptyDesignSystems(4),
    default: ds(0),
    settingsVersion: 'v7',
    systems: names.slice(0, count).map((name, n) => ({
      id: ds(n),
      folder: `.minimap/studio/design-systems/${ds(n)}`,
      name,
      hasPreview: true
    })),
    ...fields
  }
}

async function section(state: DesignSystemsSnapshot, prototypes: StudioEntry[] = []) {
  const { wrapper, api } = mountWithApp(StudioDesignSystems, { attach: true, api: { host: { id: 'win32' } } })
  mounted = wrapper
  useEnvironmentStore().environment = { name: 'Projekt', path: absolutePath('/projekt') }
  useSessionsStore().sessions = [session({ id: 's-1', title: 'Portal pflegen', status: 'running' })]
  useStudioStore().snapshot = { revision: 2, prototypes, problems: [], unset: [] }
  useStudioDesignSystemsStore().snapshot = state
  await flushPromises()
  return { wrapper, api }
}

const menuLabels = () =>
  [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].map((item) => item.textContent?.trim())

describe('Abschnitt „Designsysteme“ (design-systems/05, D14, D31, D36)', () => {
  it('zeigt Name, „Standard“ und die Session der Datei mit Statuswort; die Zahl der Prototypen im Tooltip', async () => {
    const linked = {
      ...record(5),
      id: 'pr-01m9k00000000000zz',
      prototypeKind: undefined,
      designSystem: { id: ds(0), guidanceHash: null }
    } as StudioEntry
    const { wrapper } = await section(snapshot(2), [record(0, { session: sid('s-1') }), linked])
    const rows = wrapper.findAll('[data-studio-design-system]')
    expect(rows.map((row) => row.find('.name').text())).toEqual(['Kundenportal', 'Admin'])
    expect(rows[0]!.text()).toContain('Standard')
    expect(rows[0]!.text()).toContain('Portal pflegen')
    expect(rows[0]!.text()).toContain('läuft')
    expect(rows[0]!.text()).toContain('1 geändert')
    expect(rows[0]!.attributes('title')).toBe('1 Prototyp')
    expect(rows[1]!.text()).not.toContain('Standard')
    expect(rows[1]!.text()).toContain('ohne Session')
  })

  it('zeigt „Tokens ungültig“ mit Grund, „Im Worktree geändert“ mit Namen und die verknüpfte Datei', async () => {
    const state = snapshot(1)
    state.systems[0] = { ...state.systems[0]!, invalid: 'missing-name', worktree: 'wt-farben', linkedFile: 'DESIGN.md' }
    const { wrapper } = await section(state)
    expect(wrapper.get('[data-invalid]').attributes('title')).toBe('DESIGN.md nennt keinen Namen')
    expect(wrapper.get('[data-worktree]').text()).toBe('Im Worktree geändert')
    expect(wrapper.get('[data-worktree]').attributes('title')).toBe('wt-farben')
    expect(wrapper.text()).toContain('→ DESIGN.md')
  })

  it('ein Ordner ohne DESIGN.md zeigt „DESIGN.md fehlt“, nicht „Tokens ungültig“ (D20)', async () => {
    const state = snapshot(1)
    state.systems[0] = { ...state.systems[0]!, invalid: 'missing-design' }
    const { wrapper } = await section(state)
    expect(wrapper.find('[data-invalid]').exists()).toBe(false)
    expect(wrapper.get('[data-calm]').text()).toBe('DESIGN.md fehlt')
  })

  it('klappt ein und merkt es je Ordner in den Einstellungen', async () => {
    const { wrapper, api } = await section(snapshot(2))
    const toggle = wrapper.get('[data-design-systems-toggle]')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(wrapper.find('[data-studio-design-system]').exists()).toBe(false)
    expect(toggle.text()).toContain('2')
    expect(api.settings.set).toHaveBeenLastCalledWith({
      key: 'studioDesignSystemsCollapsed',
      value: { '/projekt': true }
    })
  })

  it('zeigt ab sieben nur Standard und offenes, dazu „Alle anzeigen (n)“ und zurück', async () => {
    const { wrapper } = await section(snapshot(8), [record(3)])
    useStudioStore().selected = 'pr-01m9k00000000000da'
    await flushPromises()
    const shown = () => wrapper.findAll('[data-studio-design-system] .name').map((name) => name.text())
    expect(shown()).toEqual(['Kundenportal', 'Bericht'])
    const all = wrapper.get('[data-design-systems-all]')
    expect(all.text()).toBe('Alle anzeigen (8)')
    await all.trigger('click')
    expect(shown()).toHaveLength(8)
    expect(wrapper.get('[data-design-systems-all]').text()).toBe('Weniger anzeigen')
    await wrapper.get('[data-design-systems-all]').trigger('click')
    expect(shown()).toHaveLength(2)
  })

  it('öffnet mit Enter die Datei des Designsystems', async () => {
    const { wrapper, api } = await section(snapshot(1), [record(0)])
    api.answer(contract.browser.restore, () => ({ tabs: [], active: 0, draft: null }))
    api.answer(contract.browser.openTab, () => ({ documentEpoch: 1 }))
    await wrapper.get('[data-studio-design-system]').trigger('keydown', { key: 'Enter' })
    expect(useStudioStore().selected).toBe('pr-01m9k00000000000aa')
  })
})

describe('Menü eines Designsystems (D14, D15)', () => {
  it('Umschalt+F10 zeigt das Menü; am Standard sind Standard und Löschen gesperrt, Löschen mit Grund', async () => {
    const { wrapper } = await section(snapshot(2), [record(0)])
    await wrapper.findAll('[data-studio-design-system]')[0]!.trigger('keydown', { key: 'F10', shiftKey: true })
    expect(menuLabels()).toEqual(['Öffnen', 'Standard für neue Prototypen', 'Duplizieren …', 'Löschen …'])
    const items = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')]
    expect(items.map((item) => item.getAttribute('aria-disabled') === 'true')).toEqual([false, true, false, true])
    expect(items[3]!.getAttribute('title')).toBe('Erst ein anderes Designsystem als Standard setzen')
  })

  it('„Standard für neue Prototypen“ geht über den Store gegen den gelesenen Stand', async () => {
    const { wrapper, api } = await section(snapshot(2))
    api.answer(contract.studioDesignSystems.setDefault, () => ({ reason: 'changed' }))
    await wrapper.findAll('[data-studio-design-system]')[1]!.trigger('contextmenu')
    document.querySelectorAll<HTMLElement>('[role="menuitem"]')[1]!.click()
    await flushPromises()
    expect(api.studioDesignSystems.setDefault).toHaveBeenCalledWith({ id: ds(1), version: 'v7' })
    expect(useNoticesStore().items.at(-1)).toMatchObject({ tone: 'error', detail: 'Inzwischen geändert' })
  })

  it('Duplizieren und Löschen bitten um ihren Dialog', async () => {
    const { wrapper } = await section(snapshot(2))
    const store = useStudioDesignSystemsStore()
    const second = wrapper.findAll('[data-studio-design-system]')[1]!
    await second.trigger('contextmenu')
    document.querySelectorAll<HTMLElement>('[role="menuitem"]')[2]!.click()
    expect(store.dialog).toEqual({ kind: 'duplicate', id: ds(1) })
    await second.trigger('contextmenu')
    document.querySelectorAll<HTMLElement>('[role="menuitem"]')[3]!.click()
    expect(store.dialog).toEqual({ kind: 'delete', id: ds(1) })
  })

  it('das Plus bietet die Wege zum Anlegen; ohne Designsystem steht nur der Knopf zum Hinzufügen', async () => {
    const { wrapper } = await section(snapshot(0, { default: null }))
    expect(wrapper.find('[data-studio-design-system]').exists()).toBe(false)
    await wrapper.get('[data-design-systems-empty]').trigger('click')
    expect(menuLabels()).toEqual([
      'Aus Beschreibung …',
      'Aus dem Projekt ableiten …',
      'DESIGN.md importieren …',
      'Duplizieren …'
    ])
    document.querySelectorAll<HTMLElement>('[role="menuitem"]')[2]!.click()
    expect(useStudioDesignSystemsStore().dialog).toEqual({ kind: 'add', from: 'import' })
    // „Aus dem Projekt ableiten“ öffnet gleich „Neue Session“ (design-systems/06).
    await wrapper.get('[data-design-systems-empty]').trigger('click')
    document.querySelectorAll<HTMLElement>('[role="menuitem"]')[1]!.click()
    expect(useDialogsStore().open).toMatchObject({ kind: 'new-session', preset: { designSystem: { from: 'derive' } } })
  })
})

describe('Nicht eingerichtete DESIGN.md (D13)', () => {
  it('stehen mit „Einrichten …“ da, das um den Dialog bittet, auch mit Enter', async () => {
    const { wrapper } = await section(snapshot(1, { unset: [{ path: 'DESIGN.md' }, { path: 'docs/DESIGN.md' }] }))
    const rows = wrapper.findAll('[data-studio-design-unset]')
    expect(rows.map((row) => row.find('.path').text())).toEqual(['DESIGN.md', 'docs/DESIGN.md'])
    expect(wrapper.text()).toContain('Nicht eingerichtet')
    await rows[0]!.get('[data-design-systems-setup]').trigger('click')
    expect(useStudioDesignSystemsStore().dialog).toEqual({ kind: 'setup', path: 'DESIGN.md' })
    await rows[1]!.trigger('keydown', { key: 'Enter' })
    expect(useStudioDesignSystemsStore().dialog).toEqual({ kind: 'setup', path: 'docs/DESIGN.md' })
  })
})
