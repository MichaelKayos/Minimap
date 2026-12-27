import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { useStartEnvironments } from '@src/renderer/src/composables/use-start-environments'
import type { RecentEnvironment } from '@src/shared/environment'

const recent = (path: string) => ({ path, name: path, openedAt: 1 }) satisfies RecentEnvironment

function setup(request: () => Promise<RecentEnvironment[]>) {
  let listener: ((list: RecentEnvironment[]) => void) | undefined
  const unsubscribe = vi.fn()
  const sources = {
    subscribe: vi.fn((next: (list: RecentEnvironment[]) => void) => {
      listener = next
      return unsubscribe
    }),
    request: vi.fn(request),
    usable: vi.fn(),
    loadOverviews: vi.fn(() => Promise.resolve()),
    changed: vi.fn()
  }
  const list = useStartEnvironments(sources)
  return { list, sources, unsubscribe, emit: (next: RecentEnvironment[]) => listener?.(next) }
}

describe('useStartEnvironments: Liste der Umgebungen auf der Startseite (infrastructure/27)', () => {
  it('holt die Liste, meldet die Seite bedienbar und folgt Änderungen mit Zahlen und Fokus', async () => {
    const { list, sources, emit } = setup(() => Promise.resolve([recent('/a')]))
    list.follow()
    await vi.waitFor(() => expect(list.environments.value).toEqual([recent('/a')]))
    await nextTick()
    expect(sources.usable).toHaveBeenCalled()
    expect(sources.loadOverviews).not.toHaveBeenCalled()
    emit([recent('/a'), recent('/b')])
    expect(list.environments.value).toHaveLength(2)
    expect(sources.loadOverviews).toHaveBeenCalledOnce()
    expect(sources.changed).toHaveBeenCalledOnce()
  })

  it('eine Liste, die sich nicht laden ließ, steht als Fehler da; erneut versuchen fängt von vorn an', async () => {
    const { list, sources, unsubscribe } = setup(() => Promise.reject(new Error('kaputt')))
    list.follow()
    await vi.waitFor(() => expect(list.failure.value).toBeDefined())
    sources.request.mockResolvedValueOnce([recent('/a')])
    list.retry()
    expect(list.failure.value).toBeUndefined()
    expect(unsubscribe).toHaveBeenCalledOnce()
    expect(sources.loadOverviews).toHaveBeenCalledOnce()
    await vi.waitFor(() => expect(list.environments.value).toEqual([recent('/a')]))
    list.dispose()
    expect(unsubscribe).toHaveBeenCalledTimes(2)
  })
})
