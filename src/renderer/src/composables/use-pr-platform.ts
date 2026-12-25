/** Der Name der Plattform für Knöpfe und Überschriften: die des PRs, sonst die, zu der `origin` gehört (azure-devops/06). */
import { computed } from 'vue'
import type { PullRequest } from '../../../shared/pull-requests'
import { usePullRequestsStore } from '../stores/pull-requests'
import { usePrMessages } from './use-pr-messages'

export function usePrPlatform(pr: () => PullRequest | undefined = () => undefined) {
  const store = usePullRequestsStore()
  const messages = usePrMessages()
  const kind = computed(() => pr()?.platform?.kind ?? store.snapshot?.platform)
  return computed(() => kind.value && messages.value.pullRequests.platforms[kind.value])
}
