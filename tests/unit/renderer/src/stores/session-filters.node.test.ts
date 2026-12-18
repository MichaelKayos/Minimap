import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import type { Environment } from '@src/shared/environment'
import { settingDefaults } from '@src/shared/settings'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useSessionFilters } from '@src/renderer/src/stores/session-filters'
import { useSettingsStore } from '@src/renderer/src/stores/settings'

/** Die Fake-API dieses Tests (`tests/unit/setup-dom.ts` legt je Test eine frische an). */
let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
})
vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

const inFolder = (path: string): void => {
  useEnvironmentStore().environment = { path, name: path } as Environment
}

describe('Anzeige des Session-Baums (app-rahmen/73)', () => {
  it('ist ohne Wahl gruppiert und setzt keinen Filter', () => {
    inFolder('C:/a')
    const filters = useSessionFilters()
    expect(filters.grouping).toBe('grouped')
    filters.grouping = 'flat'
    expect(filters.active).toBe(false)
  })

  it('merkt sich die Wahl je Ordner in den Einstellungen', () => {
    inFolder('C:/a')
    const filters = useSessionFilters()
    filters.grouping = 'flat'
    expect(filters.grouping).toBe('flat')
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'sessionTreeGrouping', value: { 'C:/a': 'flat' } })
    inFolder('C:/b')
    expect(filters.grouping).toBe('grouped')
  })

  it('liest das Gemerkte nach dem Neustart; ein fremder Wert gilt als gruppiert', async () => {
    api.settings.all.mockResolvedValue({
      ...settingDefaults(),
      sessionTreeGrouping: { 'C:/a': 'flat', 'C:/b': 'tabelle' as 'flat' }
    })
    inFolder('C:/a')
    const filters = useSessionFilters()
    useSettingsStore().follow()
    await vi.waitFor(() => expect(filters.grouping).toBe('flat'))
    inFolder('C:/b')
    expect(filters.grouping).toBe('grouped')
  })

  it('gilt ohne Umgebung nur im Fenster', () => {
    const filters = useSessionFilters()
    filters.grouping = 'flat'
    expect(filters.grouping).toBe('flat')
    expect(api.settings.set).not.toHaveBeenCalled()
  })
})

describe('Zähler der Seite Sessions am gemeinsamen Status (app-rahmen/74)', () => {
  it('ein Klick setzt genau diesen Status, ein zweiter hebt ihn auf; „Alle zeigen“ sagt, welche es waren', () => {
    const filters = useSessionFilters()
    filters.selection.provider = 'codex'
    filters.pickStatus('needs-you')
    expect(filters.selection.status).toEqual(['needs-you'])
    filters.pickStatus('running')
    expect(filters.selection.status).toEqual(['running'])
    filters.pickStatus('running')
    expect(filters.selection.status).toEqual([])
    // Mehrere aus dem Menü: Der Zähler „läuft“ setzt genau „läuft“, ein zweiter Klick hebt auf.
    filters.selection.status = ['needs-you', 'running']
    filters.pickStatus('running')
    expect(filters.selection.status).toEqual(['running'])
    filters.pickStatus('running')
    expect(filters.selection.status).toEqual([])
    filters.pickStatus('free')
    expect(filters.clearStatus()).toEqual(['free'])
    expect(filters.selection.status).toEqual([])
    // Anbieter, Art und Konto bleiben.
    expect(filters.selection.provider).toBe('codex')
    expect(filters.clearStatus()).toEqual([])
  })

  it('Anbieter, Art und Konto ohne Status: das Maß der Zähler', () => {
    const filters = useSessionFilters()
    filters.selection.kind = 'native'
    filters.selection.status = ['running']
    expect(filters.acceptsIdentity({ kind: 'native', status: 'free' })).toBe(true)
    expect(filters.accepts({ kind: 'native', status: 'free' })).toBe(false)
    expect(filters.acceptsIdentity({ kind: 'terminal', status: 'running' })).toBe(false)
  })
})
