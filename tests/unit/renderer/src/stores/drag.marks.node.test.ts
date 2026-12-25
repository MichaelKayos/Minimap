import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, it } from 'vitest'
import { fakeApi } from '../../../api-module'
import { useDragStore } from '@src/renderer/src/stores/drag'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'

/** Wie lange die Marken der Züge gelten, die der Store `drag` hält (oberflaechen-architektur/07). */

beforeEach(() => {
  fakeApi()
  setActivePinia(createPinia())
  useEnvironmentStore().environment = { name: 'eins', path: '/eins' }
})

/** Ein Zug einer Datei aus dem Baum; nur, was die Marken von `DataTransfer` brauchen. */
function fileDrag(): DataTransfer {
  const values = new Map<string, string>()
  const data = {
    setData: (type: string, value: string) => void values.set(type, value),
    getData: (type: string) => values.get(type) ?? ''
  } as unknown as DataTransfer
  useDragStore().marks.startFileDrag(data, '@a.md', 'a.md')
  return data
}

it('ein Zug gilt nach seinem Ende weiter: Das Ende kann vor dem Loslassen gemeldet sein', () => {
  const data = fileDrag()
  useDragStore().fileDragEnded()
  expect(useDragStore().marks.droppedPath(data)).toBe('a.md')
})

it('ein Zug überlebt den Wechsel und das Verlassen der Umgebung nicht', () => {
  const environment = useEnvironmentStore()
  const changed = fileDrag()
  environment.environment = { name: 'zwei', path: '/zwei' }
  expect(useDragStore().marks.droppedPath(changed)).toBeUndefined()

  const left = fileDrag()
  environment.environment = undefined
  expect(useDragStore().marks.droppedPath(left)).toBeUndefined()
})

it('neue Angaben zur selben Umgebung lassen den Zug gelten', () => {
  const data = fileDrag()
  useEnvironmentStore().environment = { name: 'umbenannt', path: '/eins' }
  expect(useDragStore().marks.droppedPath(data)).toBe('a.md')
})
