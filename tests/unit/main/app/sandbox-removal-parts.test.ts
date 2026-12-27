// sandbox-projekt/08: die Fenster einer Sandbox fragen, schließen und wieder öffnen.
import { afterEach, expect, it, vi } from 'vitest'
import { removalWindows } from '@src/main/app/sandbox-removal-parts'
import type { WindowConnection } from '@src/main/ports/connection'

afterEach(() => vi.useRealTimers())

const page = (pageId: number) => ({ id: `window-${pageId}`, pageId }) as unknown as WindowConnection

function setup({ start = false, answer = async () => true, quitting = false } = {}) {
  const calls: string[] = []
  const state = { start: start ? page(9) : null, quitting, approved: true }
  let open = [
    { environment: { path: '/box' }, page: page(1) },
    { environment: { path: '/box.worktrees/ast' }, page: page(2) },
    { environment: { path: '/projekt' }, page: page(3) }
  ]
  const registry = {
    pages: () => [...open.map((one) => one.page), ...(state.start ? [state.start] : [])],
    pageShown: () => true,
    environmentPages: () => open,
    startPage: () => state.start,
    focusPage: (pageId: number) => void calls.push(`vorn ${pageId}`),
    closePage(pageId: number) {
      calls.push(`zu ${pageId}`)
      open = open.filter((one) => one.page.pageId !== pageId)
    }
  }
  const windows = removalWindows({
    windows: {
      showStartWindow() {
        calls.push('start')
        state.start ??= page(9)
      },
      registry
    },
    opener: {
      openEnvironment: async (path: string, origin: WindowConnection | null) =>
        void calls.push(`auf ${path}${origin ? ` statt ${origin.pageId}` : ''}`)
    },
    leave: {
      async askToLeave(asked: WindowConnection) {
        calls.push(`frage ${asked.pageId}`)
        return answer()
      },
      stillAllowed: () => state.approved
    },
    dialog: {},
    scopeOf: () => {},
    quitting: () => state.quitting
  } as unknown as Parameters<typeof removalWindows>[0])
  return { ...windows, calls, state }
}

const inside = (folder: string) => folder.startsWith('/box')
const transition = Symbol()

it('fragt jedes Fenster der Sandbox und ihrer Worktrees, kein anderes; ein Nein beendet das Fragen', async () => {
  const yes = setup()
  expect(await yes.mayClose(inside, transition, page(1))).toBe(true)
  expect(yes.calls).toEqual(['frage 1', 'frage 2'])
  const no = setup({ answer: async () => false })
  expect(await no.mayClose(inside, transition, page(1))).toBe(false)
  expect(no.calls).toEqual(['frage 1'])
})

it('gilt nicht mehr, wenn das Beenden der App beschlossen ist oder eine andere Frage sie ersetzte', async () => {
  expect(await setup({ quitting: true }).mayClose(inside, transition, page(1))).toBe(false)
  const replaced = setup()
  replaced.state.approved = false
  expect(await replaced.mayClose(inside, transition, page(1))).toBe(false)
})

it('holt ein Fenster nach vorn, das den Nutzer fragt, außer es ist das, in dem er gerade ist', async () => {
  vi.useFakeTimers()
  const { mayClose, calls } = setup({ answer: () => new Promise((resolve) => setTimeout(() => resolve(true), 1_000)) })
  const answered = mayClose(inside, transition, page(1))
  await vi.advanceTimersByTimeAsync(2_000)
  expect(await answered).toBe(true)
  expect(calls).toEqual(['frage 1', 'frage 2', 'vorn 2'])
})

it('aus dem Fenster der Sandbox kommt die Startseite, bevor es zugeht, auch neben anderen Fenstern', async () => {
  const { close, calls } = setup()
  const { closed, reopen } = await close(inside, transition, page(1))
  expect(closed).toBe(true)
  expect(calls).toEqual(['start', 'zu 1', 'zu 2'])
  calls.length = 0
  await reopen()
  expect(calls).toEqual(['auf /box.worktrees/ast', 'auf /box statt 9'])
})

it('von der Startseite bleibt sie auch nach dem Wiederöffnen stehen', async () => {
  const { close, calls } = setup({ start: true })
  const { reopen } = await close(inside, transition, page(9))
  await reopen()
  expect(calls).toEqual(['zu 1', 'zu 2', 'auf /box.worktrees/ast', 'auf /box'])
})

it('öffnet nichts mehr, wenn die App inzwischen endet', async () => {
  const { close, calls, state } = setup()
  const { reopen } = await close(inside, transition, page(1))
  state.quitting = true
  calls.length = 0
  await reopen()
  expect(calls).toEqual([])
})
