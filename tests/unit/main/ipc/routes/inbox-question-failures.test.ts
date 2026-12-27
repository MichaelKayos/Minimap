// Der Weg der nicht gesendeten Antworten zur Unterhaltung (cli-aufrufe/57): erst der Stand, dann jede Änderung.
import { expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { inbox } from '@src/shared/contract/inbox'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { routeInbox } from '@src/main/ipc/routes/inbox'
import { questionFailures } from '@src/main/agent-inbox/autopilot-question-failures'
import type { AutopilotQuestionRun } from '@src/main/ports/autopilot-questions'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

const root = absolutePath('/repo')
type Args = Parameters<typeof routeInbox>

function setup(environment: { path: string } | null, runs?: Partial<AutopilotQuestionRun>[]) {
  const failures = questionFailures({ list: async () => (runs ?? []) as AutopilotQuestionRun[] })
  const autopilot = runs && ({ failures } as unknown as Args[9])
  const scopes = createConnectionScopes(vi.fn())
  const routes = routeHarness<Page>((router) =>
    routeInbox(
      router,
      { reminders: {} } as unknown as Args[1],
      { environmentOf: () => environment } as unknown as Args[2],
      scopes.scopeOf,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      autopilot
    )
  )
  return { routes, failures }
}

it('nennt je Frage den Grund und meldet einen neuen an das Fenster', async () => {
  const runs: Partial<AutopilotQuestionRun>[] = [
    { questionId: 'frage-1', failure: 'too-large' },
    { questionId: 'frage-2' }
  ]
  const { routes, failures } = setup({ path: root }, runs)
  const sender = fakePage(1)
  expect(await routes.call(inbox.questionFailures, undefined, sender)).toEqual({ 'frage-1': 'too-large' })
  runs[1]!.failure = 'flag-unknown'
  await failures.changed(root)
  expect(sender.send).toHaveBeenLastCalledWith(inbox.questionFailuresChanged.channel, {
    'frage-1': 'too-large',
    'frage-2': 'flag-unknown'
  })
})

it('ist ohne Umgebung oder ohne Rückfragen leer', async () => {
  expect(await setup(null, []).routes.call(inbox.questionFailures, undefined, fakePage(1))).toEqual({})
  expect(await setup({ path: root }).routes.call(inbox.questionFailures, undefined, fakePage(1))).toEqual({})
})
