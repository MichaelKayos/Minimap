/** Der Stand der Release-Dateien im Fenster (releases/04). */
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { contract } from '@src/shared/contract'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useReleasesStore, type ReleaseWrite } from '@src/renderer/src/stores/releases'
import { useFakeApi } from '../../../api-module'
import { createFakeApi, type FakeApi } from '../../../fake-api'
import { releaseFile } from '../../../release-builders'

let api: FakeApi
beforeEach(() => {
  setActivePinia(createPinia())
  api = useFakeApi(createFakeApi())
})

const send = (revision: number, ...versions: string[]): void =>
  api.emit('releases.state', { revision, files: versions.map((version) => releaseFile({ version })), problem: null })

describe('useReleasesStore', () => {
  it('beobachtet einmal für alle, bis der Letzte loslässt, und kennt danach keinen Stand mehr', () => {
    const releases = useReleasesStore()
    const [first, second] = [releases.watch(), releases.watch()]
    expect(api.listeners('releases.state')).toBe(1)
    send(1, '0.1.0')
    first()
    first()
    expect(releases.lists.open).toHaveLength(1)
    second()
    expect(api.listeners('releases.state')).toBe(0)
    expect(releases.folder).toBeUndefined()
    // Ohne Stand gilt eine Datei als da, sonst fiele eine gemerkte Seite beim Start weg.
    expect(releases.exists('0.1.0.md')).toBe(true)
  })

  it('verwirft einen älteren Stand, auch nach einem neuen Beobachten', () => {
    const releases = useReleasesStore()
    const stop = releases.watch()
    send(5, '0.1.0', '0.2.0')
    send(4)
    expect(releases.lists.open).toHaveLength(2)
    stop()
    releases.watch()
    send(5)
    expect(releases.folder).toBeUndefined()
    send(6, '0.3.0')
    expect(releases.exists('0.3.0.md')).toBe(true)
    expect(releases.exists('0.1.0.md')).toBe(false)
  })

  it('beobachtet nach einem Wechsel der Umgebung den neuen Ordner', async () => {
    const releases = useReleasesStore()
    const watch = vi.spyOn(api.releases, 'watch')
    releases.watch()
    send(1, '0.1.0')
    useEnvironmentStore().environment = { name: 'Neu', path: '/neu' } as never
    await nextTick()
    expect(watch).toHaveBeenCalledTimes(2)
    expect(releases.folder).toBeUndefined()
  })

  it('nennt einen Grund, wenn der Hauptprozess nicht antwortet', async () => {
    const { previewCreate, create, preview, save } = contract.releases
    for (const channel of [previewCreate, create, preview, save])
      api.answer(channel, () => {
        throw new Error('weg')
      })
    const writes: ReleaseWrite[] = [
      { create: { version: '0.1.0', name: null, plannedReleaseDate: null } },
      { changes: [{ fileName: '0.1.0.md', hash: 'h', fields: { scope: [] } }] }
    ]
    for (const write of writes) {
      expect(await useReleasesStore().preview(write)).toEqual({ reason: 'failed', fileName: null })
      expect(await useReleasesStore().save(write)).toEqual({ reason: 'failed', fileName: null, written: [] })
    }
  })
})
