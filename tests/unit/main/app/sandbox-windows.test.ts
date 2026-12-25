// sandbox-projekt/08, 09: die Fenster einer Sandbox schließen, bevor sie umzieht oder gelöscht wird.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { closeWindowsIn } from '@src/main/app/sandbox-windows'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

function setup(others: number) {
  let environments = [
    { environment: { path: '/box' }, page: { pageId: 1 } },
    { environment: { path: '/box/tief' }, page: { pageId: 2 } }
  ]
  const calls: string[] = []
  const rest = Array.from({ length: others }, (_, index) => ({ pageId: 10 + index }))
  const windows = {
    showStartWindow: () => void calls.push('start'),
    registry: {
      pages: () => [...environments.map(({ page }) => page), ...rest],
      pageShown: (pageId: number) => pageId !== 11,
      environmentPages: () => environments,
      closePage(pageId: number, permission: unknown) {
        calls.push(`zu ${pageId}`)
        expect(permission).toEqual({ transition })
      }
    }
  } as unknown as Parameters<typeof closeWindowsIn>[0]
  const transition = Symbol()
  const result = vi.fn()
  return {
    calls,
    result,
    /** Das Fenster ist wirklich zu. */
    closed: (pageId: number) => (environments = environments.filter(({ page }) => page.pageId !== pageId)),
    run(showStart = false) {
      const inside = (folder: string) => folder.startsWith('/box')
      void closeWindowsIn(windows, inside, transition, { limitMs: 300, showStart }).then(result)
    }
  }
}

it('wartet, bis jedes Fenster zu ist', async () => {
  const target = setup(1)
  target.run()
  target.closed(1)
  await vi.advanceTimersByTimeAsync(100)
  expect(target.result).not.toHaveBeenCalled()
  target.closed(2)
  await vi.advanceTimersByTimeAsync(100)
  expect(target.result).toHaveBeenCalledExactlyOnceWith(true)
})

it.each<[string, number, boolean, string[]]>([
  ['ist sonst keines da, kommt zuerst die Startseite, sonst endete die App', 0, false, ['start', 'zu 1', 'zu 2']],
  ['neben einem anderen nicht', 1, false, ['zu 1', 'zu 2']],
  ['auf Wunsch immer', 1, true, ['start', 'zu 1', 'zu 2']]
])('Startseite: %s', (_name, others, showStart, calls) => {
  const target = setup(others)
  target.run(showStart)
  expect(target.calls).toEqual(calls)
})

it('nennt ein Fenster, das offen bleibt', async () => {
  const target = setup(1)
  target.run()
  target.closed(1)
  await vi.advanceTimersByTimeAsync(400)
  expect(target.result).toHaveBeenCalledExactlyOnceWith(false)
})
