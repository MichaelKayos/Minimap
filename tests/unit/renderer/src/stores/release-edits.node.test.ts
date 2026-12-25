/** Die Eingaben auf den Seiten der Releases (releases/08 und 10), je Datei und ohne Oberfläche. */
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import type { ReleaseFile, ReleaseFolderProblem } from '@src/shared/releases/change'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useReleaseEditsStore } from '@src/renderer/src/stores/release-edits'
import { useReleasesStore } from '@src/renderer/src/stores/releases'
import { useFakeApi } from '../../../api-module'
import { createFakeApi, type FakeApi } from '../../../fake-api'
import { newer, readFile, release, releaseFile } from '../../../release-builders'

const FILE = '0.1.0.md'
const hof = release({ name: 'Hof' })

let api: FakeApi
let revision = 0
beforeEach(() => {
  setActivePinia(createPinia())
  api = useFakeApi(createFakeApi())
  revision = 0
  useReleasesStore().watch()
})

async function send(files: ReleaseFile[], problem: ReleaseFolderProblem | null = null): Promise<void> {
  api.emit('releases.state', { revision: ++revision, files, problem })
  await nextTick()
}

/** Gelesen ist 0.1.0 „Hof“, eingegeben „Neu“. */
async function edited() {
  const edits = useReleaseEditsStore()
  await send([releaseFile(hof)])
  edits.edit(FILE, { name: 'Neu' }, hof)
  return edits
}

describe('useReleaseEditsStore', () => {
  it('macht aus einer Eingabe eine Änderung am gelesenen Stand, bis sie verworfen wird', async () => {
    const edits = await edited()
    expect(edits.changesOf(FILE)).toEqual([{ fileName: FILE, hash: `h-${FILE}`, fields: { name: 'Neu' } }])
    expect(edits.isEdited('0.2.0.md')).toBe(false)
    edits.discard(FILE)
    expect(edits.isEdited(FILE)).toBe(false)
  })

  it('sammelt Kriterien neben den Feldern und zeigt sie mit den Eingaben', async () => {
    const edits = await edited()
    const criteria = [{ title: 'Doku', done: true }]
    edits.editCriteria(FILE, criteria, hof)
    expect(edits.criteriaOf(FILE, hof)).toEqual(criteria)
    expect(edits.changesOf(FILE)[0]?.fields).toEqual({ name: 'Neu', criteria })
  })

  it('bezieht die Eingabe auf einen neuen Stand und lässt sie fallen, sobald er sie enthält', async () => {
    const edits = await edited()
    await send([newer(releaseFile(hof))])
    expect(edits.changesOf(FILE)[0]?.hash).toBe(`neu-${FILE}`)
    await send([releaseFile({ name: 'Neu' })])
    expect(edits.editOf(FILE)).toEqual({})
  })

  it('behält sie an einer ungültigen Datei und bei einem unlesbaren Ordner, ohne sie schreiben zu lassen', async () => {
    const edits = await edited()
    await send([readFile(FILE, 'version: "0.1')])
    expect(edits.changesOf(FILE)).toEqual([])
    await send([], 'unreadable')
    await send([releaseFile(hof)])
    expect(edits.isEdited(FILE)).toBe(true)
  })

  it('vergisst sie, wenn es die Datei nicht mehr gibt oder die Umgebung wechselt', async () => {
    const edits = await edited()
    await send([])
    expect(edits.editOf(FILE)).toEqual({})
    edits.edit(FILE, { name: 'Neu' }, hof)
    useEnvironmentStore().environment = { name: 'Neu', path: absolutePath('/neu') }
    await nextTick()
    expect(edits.editOf(FILE)).toEqual({})
  })
})
