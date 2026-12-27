import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { effectScope, type EffectScope } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { studioDesignSystems } from '@src/shared/contract/studio-design-systems'
import { absolutePath } from '@src/shared/brands'
import { emptyDesignSystems, type DesignSystemsSnapshot } from '@src/shared/studio/design-systems-model'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { useStudioDesignSystemsStore } from '@src/renderer/src/stores/studio-design-systems'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'

const id = 'ds-01m9ka00000000000a'
const other = 'ds-01m9ka00000000000b'

const stand = (revision: number, fields: Partial<DesignSystemsSnapshot> = {}): DesignSystemsSnapshot => ({
  ...emptyDesignSystems(revision),
  default: id,
  settingsVersion: 'v1',
  systems: [{ id, folder: `.minimap/studio/design-systems/${id}`, name: 'Kundenportal', hasPreview: true }],
  ...fields
})

let api: FakeApi
let scope: EffectScope

beforeEach(() => {
  api = fakeApi()
  api.answer(studioDesignSystems.show, () => undefined)
  setActivePinia(createPinia())
  scope = effectScope()
  scope.run(() => useStudioDesignSystemsStore().follow())
})

afterEach(() => scope.stop())

describe('Designsysteme in der Oberfläche (design-systems/03)', () => {
  it('folgt dem Stand und verwirft einen älteren', async () => {
    const store = useStudioDesignSystemsStore()
    expect(api.studioDesignSystems.show).toHaveBeenCalledTimes(1)
    api.emit('studioDesignSystems.snapshot', stand(2))
    api.emit('studioDesignSystems.snapshot', stand(1, { default: null }))
    await flushPromises()
    expect(store.defaultId).toBe(id)
    expect(store.systems.map((system) => system.name)).toEqual(['Kundenportal'])
  })

  it('setzt den Standard gegen den gelesenen Stand der Einstellung', async () => {
    const store = useStudioDesignSystemsStore()
    api.emit('studioDesignSystems.snapshot', stand(3))
    api.answer(studioDesignSystems.setDefault, () => ({ reason: 'changed' }))
    expect(await store.setDefault(other)).toEqual({ reason: 'changed' })
    expect(api.studioDesignSystems.setDefault).toHaveBeenCalledWith({ id: other, version: 'v1' })
  })
  it('merkt „eingeklappt“ ohne Umgebung nur im Fenster (design-systems/05)', () => {
    const store = useStudioDesignSystemsStore()
    expect(store.collapsed).toBe(false)
    store.collapsed = true
    expect(store.collapsed).toBe(true)
    expect(api.settings.set).not.toHaveBeenCalledWith(expect.objectContaining({ key: 'studioDesignSystemsCollapsed' }))
  })

  it('hält die Bitte um einen Dialog, bis sie geschlossen wird; sie endet mit der Umgebung', () => {
    const store = useStudioDesignSystemsStore()
    store.requestAdd('import')
    expect(store.dialog).toEqual({ kind: 'add', from: 'import' })
    store.requestSetup('DESIGN.md')
    expect(store.dialog).toEqual({ kind: 'setup', path: 'DESIGN.md' })
    store.closeDialog()
    expect(store.dialog).toBeUndefined()
    store.requestDelete(id)
    scope.stop()
    expect(store.dialog).toBeUndefined()
  })

  it('„Standard für neue Prototypen“ gelingt ohne Meldung', async () => {
    const store = useStudioDesignSystemsStore()
    api.answer(studioDesignSystems.setDefault, () => ({ ok: true, version: 'v2' }))
    expect(await store.makeDefault(other)).toBe(true)
    expect(useNoticesStore().items).toEqual([])
  })

  describe('Wechsel der Umgebung während einer Anfrage', () => {
    const here = { name: 'hier', path: absolutePath('/hier') }
    const there = { name: 'dort', path: absolutePath('/dort') }
    /** Eine Antwort, die erst kommt, wenn der Test sie freigibt. */
    function later<T>() {
      let release!: (value: T) => void
      const promise = new Promise<T>((resolve) => (release = resolve))
      return { promise, release }
    }

    beforeEach(() => {
      useEnvironmentStore().environment = here
    })

    it('ein Dialog endet mit dem Wechsel', async () => {
      const store = useStudioDesignSystemsStore()
      store.requestDelete(id)
      useEnvironmentStore().environment = there
      await flushPromises()
      expect(store.dialog).toBeUndefined()
    })

    it('ein Anlegen, das nach dem Wechsel antwortet, öffnet nichts und schließt den neuen Dialog nicht', async () => {
      const store = useStudioDesignSystemsStore()
      const answer = later<{ ok: true }>()
      api.answer(studioDesignSystems.duplicate, () => answer.promise)
      const open = vi.spyOn(useStudioStore(), 'open')
      store.requestDuplicate(id)
      const created = store.duplicate(id, 'Kopie')
      useEnvironmentStore().environment = there
      await flushPromises()
      store.requestAdd('import')
      answer.release({ ok: true })
      expect(await created).toBeUndefined()
      expect(open).not.toHaveBeenCalled()
      expect(store.dialog).toEqual({ kind: 'add', from: 'import' })
    })

    it('ein Löschen und eine Dateiwahl, die nach dem Wechsel antworten, ändern nichts', async () => {
      const store = useStudioDesignSystemsStore()
      const deleted = later<{ reason: 'changed' }>()
      const chosen = later<{ path: string; name: string }>()
      api.answer(studioDesignSystems.delete, () => deleted.promise)
      api.answer(studioDesignSystems.chooseFile, () => chosen.promise)
      store.requestDelete(id)
      const removing = store.remove(id, null)
      const choosing = store.chooseFile()
      useEnvironmentStore().environment = there
      await flushPromises()
      store.requestAdd('import')
      deleted.release({ reason: 'changed' })
      chosen.release({ path: '/hier/DESIGN.md', name: 'DESIGN.md' })
      expect(await removing).toBeUndefined()
      expect(await choosing).toBeUndefined()
      expect(store.dialog).toEqual({ kind: 'add', from: 'import' })
    })
  })
})
