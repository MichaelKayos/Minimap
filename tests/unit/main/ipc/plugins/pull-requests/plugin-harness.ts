/** Der Haupt-Teil der Pull Requests am Schalter der Liste, mit Ablage und GitHub im Speicher, für seine Tests. */
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { vi } from 'vitest'
import { jsonPullRequests } from '@src/main/adapters/app-data/pull-request-profile'
import { jsonSettings } from '@src/main/adapters/app-data/settings'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { createPluginContributions } from '@src/main/ipc/plugins/contributions'
import { pullRequestsMain } from '@src/main/ipc/plugins/pull-requests'
import { switchMainPlugins } from '@src/main/ipc/plugins/switch'
import type { PullRequestGit } from '@src/main/ports/pull-request-git'
import type { PullsReply } from '@src/main/ports/pull-request-watch'
import { localEvents } from '@src/main/page/local-events'
import { createSettings } from '@src/main/settings'
import { createActivations } from '@src/main/workflows/triggers/storage'
import { absolutePath } from '@src/shared/brands'
import type { PullRequest } from '@src/shared/pull-requests'
import { fakeAppData, memoryAppData } from '@tests/fakes/app-data'
import { fakePage } from '@tests/fakes/connection'
import { recordingEvents } from '@tests/fakes/event-sink'
import { fakeGit } from '@tests/fakes/git'
import { fakeGitHubClaims } from '@tests/fakes/github-claims'
import { memoryFiles } from '@tests/fakes/memory-files'
import { pull, pullsRead } from '@tests/fakes/watched-pulls'
import { routeHarness } from '@tests/support/route-harness'

export const root = absolutePath('/projects/demo')
export const settled = () => new Promise<void>((done) => setImmediate(done))

export function setUp(listed: PullRequest[] = []) {
  const { appData } = memoryAppData()
  const log = { error: vi.fn(), info: vi.fn() }
  const events = recordingEvents()
  const local = localEvents(vi.fn())
  const workflows = jsonWorkflows(appData)
  const world: { reply: PullsReply } = { reply: pullsRead([pull(1)]) }
  const [page, other] = [fakePage(1), fakePage(2)]
  const watched = vi.fn(async () => world.reply)
  const fastlane = vi.fn<PullRequestGit['fastlane']>(async () => ({ value: true }))
  const touch = vi.fn()
  const github = fakeGitHubClaims()
  const remote = github.remote()
  const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
  const parts = {
    settings,
    git: fakeGit(),
    files: memoryFiles({}),
    prProfile: jsonPullRequests(appData),
    workflows,
    workContexts: { projectId: async () => ({ value: 'project' }) },
    machine: { identity: () => ({ machineId: 'id-1', label: 'Büro' }) },
    ports: {
      pullRequestGit: {
        watched,
        fastlane,
        claims: async () => ({ value: remote }),
        sync: async () => ({ value: { items: listed, login: 'kim' } })
      }
    },
    autopilot: { touch },
    scopes: createConnectionScopes(vi.fn()),
    registry: {
      environmentOf: ({ id }: { id: string }) =>
        id === other.id ? { path: absolutePath('/projects/other'), name: 'other' } : { path: root, name: 'demo' },
      environmentPages: () => [
        { page, environment: { path: root, name: 'demo' } },
        { page: other, environment: { path: absolutePath('/projects/other'), name: 'other' } }
      ]
    }
  }
  const contributions = createPluginContributions(log)
  const feed = { on: local.on, since: async () => ({ events: [], more: false }) }
  const route = routeHarness((router) =>
    switchMainPlugins([pullRequestsMain], router, parts as never, log, { settings, events, contributions, feed })
  )
  const activations = createActivations(workflows, root, {
    publish(name, payload) {
      events.publish(name, payload)
      const last = events.events.at(-1)
      if (last) local.deliver(last)
    }
  })
  const base = { id: 'review', version: '1', file: 'review.bpmn', environment: root, keys: [], nonce: 'n', stamp: '' }
  const activate = () =>
    activations.register(
      {
        ...base,
        actor: activations.identify()?.actor ?? '',
        trigger: { kind: 'event', event: 'pull-requests.label-added' },
        completed: [],
        next: 0,
        missed: 0,
        status: 'active'
      },
      []
    )
  return {
    github,
    fastlane,
    touch,
    page,
    other,
    events,
    world,
    watched,
    route,
    contributions,
    activations,
    activate,
    settings
  }
}
