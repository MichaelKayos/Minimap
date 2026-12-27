/** Der Stapel an die Fenster (workflows/90): nur, was für ein Fenster anders ist. */
import { expect, it } from 'vitest'
import { createStackViews } from '@src/main/ipc/routes/workflow-stack'
import { absolutePath } from '@src/shared/brands'
import { workflowRuns } from '@src/shared/contract/workflow-runs'
import { fakePage } from '@tests/fakes/connection'

it('meldet den Stapel nur, wenn er sich geändert hat, und nur, wer nach ihm gefragt hat', () => {
  const pages = ['eins', 'zwei'].map((name, at) => ({
    environment: { name, path: absolutePath('/' + name) },
    page: fakePage(at + 1)
  }))
  const work = { environment: absolutePath('/eins'), key: 'a#1', pull: 1, fastlane: false, at: 1 } as const
  let state: 'running' | 'halted' = 'running'
  const { tell, view } = createStackViews(() => ({ lane: undefined, works: [{ ...work, state }], haltedTickets: [] }), {
    environmentPages: () => pages
  })
  const [first, second] = pages
  if (!first || !second) throw new Error('Fenster fehlt')
  view(first.page, first.environment.path)
  const heard = () =>
    pages.map(({ page }) => page.send.mock.calls.filter(([channel]) => channel === workflowRuns.stackChanged.channel))
  tell()
  tell()
  expect(heard().map((all) => all.length)).toEqual([0, 0])
  state = 'halted'
  tell()
  expect(heard().map((all) => all.length)).toEqual([1, 0])
})
