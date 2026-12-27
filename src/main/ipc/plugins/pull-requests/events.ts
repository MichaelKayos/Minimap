/**
 * `pull-requests.*` (workflows/71, ADR 0050): Die Erweiterung liest GitHub regelmäßig, solange in der Umgebung ein
 * Autopilot oder ein wartender Lauf auf sie hört oder ein Schritt seine Bedingungen prüft (`createPullRequestWatch`), und
 * meldet, was der Vergleich findet. Ob etwas zuhört, prüft sie nach jeder Änderung an Aktivierungen und Läufen. Im selben
 * Durchgang liest sie die Ansprüche der Rechner (workflows/85) und die Features der Pull Requests (workflows/88), bevor ein
 * Ereignis einen Autopiloten weckt.
 */
import type { AbsolutePath } from '../../../../shared/brands'
import { pullRequests } from '../../../../shared/contract/pull-requests'
import type { pullRequestsPlugin } from '../../../../shared/plugins/pull-requests'
import type { Settings } from '../../../settings'
import type { WindowRegistry } from '../../../ports/window-registry'
import type { PullRequestGit } from '../../../ports/pull-request-git'
import type { PullRequestProfile } from '../../../ports/pull-request-profile'
import type { WorkflowProfile } from '../../../ports/workflow-profile'
import { publish as publishTo } from '../../../page/publish'
import {
  createPullRequestWatch,
  type createPullRequestClaims,
  type createRecordFeatures,
  type PullChange
} from '../../../pull-requests'
import { autopilotOnPulls, awaitedPulls, awaitsPulls } from '../../../workflows'
import type { PluginScope } from '../define'

interface EventParts {
  prProfile: Pick<PullRequestProfile, 'watch'>
  workflows: WorkflowProfile
  ports: { pullRequestGit: Pick<PullRequestGit, 'watched'> }
  registry: Pick<WindowRegistry, 'environmentPages'>
  settings: Pick<Settings, 'get'>
}

/** Was die Aktivierungen und Läufe der Umgebung ändert. */
const DEMAND = [
  'workflow.activation-changed',
  'workflow.run-waiting',
  'workflow.run-resumed',
  'workflow.run-ended'
] as const

interface Claims extends Pick<ReturnType<typeof createPullRequestClaims>, 'refresh' | 'tidy'> {
  /** Die Pull Requests sind neu gelesen: Auch der Stand der Ansprüche ist vielleicht ein anderer. */
  told(): void
}

export function createPullRequestEvents(
  core: EventParts,
  scope: PluginScope<typeof pullRequestsPlugin>,
  claims: Claims,
  features: Pick<ReturnType<typeof createRecordFeatures>, 'refresh'>
) {
  function publish(environment: AbsolutePath, change: PullChange) {
    const pull = { environment, ...change.pull }
    switch (change.kind) {
      case 'label-added':
        return scope.publish('pull-requests.label-added', { ...pull, label: change.label })
      case 'opened':
        return scope.publish('pull-requests.opened', pull)
      case 'ready-for-review':
        return scope.publish('pull-requests.ready-for-review', pull)
      case 'checks-finished':
        return scope.publish('pull-requests.checks-finished', { ...pull, result: change.result })
      case 'review-submitted':
        return scope.publish('pull-requests.review-submitted', { ...pull, verdict: change.verdict })
      case 'merged':
        return scope.publish('pull-requests.merged', pull)
    }
  }
  const watch = createPullRequestWatch({
    interval: () => core.settings.get('pullRequestsInterval') * 60_000,
    read: async (root, known) => {
      const open = known && [...new Set([...known.open, ...awaitedPulls(core.workflows, root)])]
      const reply = await core.ports.pullRequestGit.watched(root, known && open && { ...known, open })
      if ('value' in reply) await Promise.all([claims.refresh(root), features.refresh(root, reply.value)])
      return reply
    },
    tidy: (root, wanted) => claims.tidy(root, () => wanted() && autopilotOnPulls(core.workflows, root)),
    store: core.prProfile.watch,
    needed: (root) => awaitsPulls(core.workflows, root),
    publish,
    changed: (root, state) => {
      claims.told()
      for (const { page, environment } of core.registry.environmentPages())
        if (environment.path === root) publishTo(page, pullRequests.watchChanged, state)
    }
  })
  for (const name of DEMAND)
    scope.events.on(name, ({ payload }) => {
      if (payload.environment) watch.wake(payload.environment)
    })
  return watch
}
