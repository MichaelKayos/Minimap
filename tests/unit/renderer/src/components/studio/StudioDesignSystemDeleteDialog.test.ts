import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import StudioDesignSystemDeleteDialog from '@src/renderer/src/components/studio/StudioDesignSystemDeleteDialog.vue'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { useStudioDesignSystemsStore } from '@src/renderer/src/stores/studio-design-systems'
import { contract } from '@src/shared/contract'
import { emptyDesignSystems } from '@src/shared/studio/design-systems-model'
import type { StudioEntry } from '@src/shared/studio/model'
import { session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const portal = 'ds-01m9ka00000000000a'
const marketing = 'ds-01m9ka00000000000b'
const abend = 'ds-01m9ka00000000000c'
const record = 'pr-01m9k00000000000ma'

const entry = (id: string, name: string, fields: Partial<StudioEntry> = {}): StudioEntry =>
  ({
    kind: 'editable',
    file: `.minimap/studio/prototypes/${id}.json`,
    version: `v-${id.slice(-2)}`,
    id,
    name,
    createdAt: '2026-12-18T09:00:00.000Z',
    source: null,
    openNotes: 0,
    ...fields
  }) as StudioEntry

const systems = [
  { id: portal, folder: `.minimap/studio/design-systems/${portal}`, name: 'Kundenportal', hasPreview: true },
  { id: marketing, folder: `.minimap/studio/design-systems/${marketing}`, name: 'Marketing', hasPreview: true },
  { id: abend, folder: `.minimap/studio/design-systems/${abend}`, name: 'Abend', hasPreview: true }
]

async function open(prototypes: StudioEntry[], id = marketing) {
  const { wrapper, api } = mountWithApp(StudioDesignSystemDeleteDialog, { props: { id }, attach: true })
  mounted = wrapper
  useSessionsStore().sessions = [session({ id: 's-marke', title: 'Marketing pflegen', status: 'needs-you' })]
  useStudioStore().snapshot = { revision: 2, prototypes, problems: [], unset: [] }
  const store = useStudioDesignSystemsStore()
  store.snapshot = { ...emptyDesignSystems(3), default: portal, settingsVersion: 'v1', systems }
  store.dialog = { kind: 'delete', id }
  await flushPromises()
  return { wrapper, api, store }
}

const designRecord = entry(record, 'Marketing', {
  prototypeKind: 'design-system',
  designSystem: { id: marketing, guidanceHash: null },
  session: sid('s-marke')
})
const linked = [
  entry('pr-01m9k00000000000p1', 'Rechnungen', { designSystem: { id: marketing, guidanceHash: 'h' } }),
  entry('pr-01m9k00000000000p2', 'Angebote', { designSystem: { id: marketing, guidanceHash: null } }),
  entry('pr-01m9k00000000000p3', 'Kunden', { designSystem: { id: portal, guidanceHash: null } })
]

describe('Designsystem löschen (design-systems/12, D15, D34)', () => {
  it('zeigt Ordner, Session mit Statuswort, „n Prototypen umhängen auf“ mit dem Standard vorbelegt und die Liste', async () => {
    const { wrapper } = await open([designRecord, ...linked])
    expect(wrapper.get('h1').text()).toBe('Designsystem löschen')
    expect(wrapper.get('[data-delete-name]').text()).toBe('Marketing')
    expect(wrapper.get('[data-delete-folder]').text()).toBe(`.minimap/studio/design-systems/${marketing}/`)
    expect(wrapper.get('[data-delete-session]').text()).toBe('Marketing pflegen · braucht dich')
    expect(wrapper.text()).toContain('2 Prototypen umhängen auf')
    const select = wrapper.get('[data-delete-target]')
    expect((select.element as HTMLSelectElement).value).toBe(portal)
    expect(select.attributes('autofocus')).toBeDefined()
    const options = select.findAll('option').map((option) => option.text())
    expect(options).toEqual(['Kundenportal (Standard)', 'Abend', 'Keins'])
    expect(wrapper.findAll('[data-delete-affected] li').map((item) => item.text())).toEqual(['Angebote', 'Rechnungen'])
    expect(wrapper.get('[data-delete-submit]').classes()).toContain('danger')
  })

  it('ohne Prototypen: keine Auswahl, Fokus auf „Abbrechen“, „ohne Session“ als Wort', async () => {
    const { wrapper } = await open([entry(record, 'Marketing', { ...designRecord, session: undefined })])
    expect(wrapper.find('[data-delete-target]').exists()).toBe(false)
    expect(wrapper.find('[data-delete-affected]').exists()).toBe(false)
    expect(wrapper.get('[data-delete-cancel]').attributes('autofocus')).toBeDefined()
    expect(wrapper.get('[data-delete-session]').text()).toBe('ohne Session')
  })

  it('„Löschen“ geht über den Store mit Ziel, Datei und den gelesenen Ständen; danach schließt der Dialog', async () => {
    const { wrapper, api, store } = await open([designRecord, ...linked])
    await wrapper.get('[data-delete-target]').setValue(abend)
    api.answer(contract.studioDesignSystems.delete, () => ({ ok: true }))
    await wrapper.get('[data-delete-form]').trigger('submit')
    await flushPromises()
    expect(api.studioDesignSystems.delete).toHaveBeenCalledWith({
      id: marketing,
      record: { prototype: record, version: 'v-ma' },
      target: abend,
      prototypes: [
        { prototype: 'pr-01m9k00000000000p2', version: 'v-p2' },
        { prototype: 'pr-01m9k00000000000p1', version: 'v-p1' }
      ]
    })
    expect(store.dialog).toBeUndefined()
    expect(api.sessions.stop).not.toHaveBeenCalled()
  })

  it('„Keins“ hängt ab; eine Ablehnung steht als Wort im Dialog, der offen bleibt', async () => {
    const { wrapper, api, store } = await open([designRecord, ...linked])
    const select = wrapper.get('[data-delete-target]')
    ;(select.element as HTMLSelectElement).selectedIndex = 2
    await select.trigger('change')
    api.answer(contract.studioDesignSystems.delete, () => ({ reason: 'changed' }))
    await wrapper.get('[data-delete-form]').trigger('submit')
    await flushPromises()
    expect(api.studioDesignSystems.delete).toHaveBeenCalledWith(expect.objectContaining({ target: null }))
    expect(wrapper.get('[role="alert"]').text()).toBe(
      'Inzwischen geändert; schon umgehängte Prototypen bleiben umgehängt'
    )
    expect(store.dialog).toEqual({ kind: 'delete', id: marketing })
  })

  it('ist das zu löschende Standard, steht es nie in der Auswahl; der Hauptprozess nennt den Grund', async () => {
    const { wrapper, api } = await open([entry(record, 'Kundenportal'), ...linked], portal)
    const select = wrapper.get('[data-delete-target]')
    expect(select.findAll('option').map((option) => option.text())).toEqual(['Abend', 'Marketing', 'Keins'])
    expect((select.element as HTMLSelectElement).value).toBe(abend)
    api.answer(contract.studioDesignSystems.delete, () => ({ reason: 'is-default' }))
    await wrapper.get('[data-delete-form]').trigger('submit')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('Erst ein anderes Designsystem als Standard setzen')
  })
})
