import { computed } from 'vue'
import { useGitWorkingStore } from '../stores/git-working'
import { useGitCheckoutStore } from '../stores/git-checkout'
import { useGitBranchesStore } from '../stores/git-branches'
import { useWorktreesStore } from '../stores/worktrees'

/** Eine reaktive Sicht auf die bestehenden Beobachter. Kein eigener Cache oder zweiter Abruf. */
export function useRepositoryState() {
  const changes = useGitWorkingStore()
  const branchList = useGitBranchesStore()
  const checkout = useGitCheckoutStore()
  const trees = useWorktreesStore()
  const working = computed(() => (changes.read.kind === 'read' ? changes.read.state : undefined))
  const workingReason = computed(() => (changes.read.kind === 'failed' ? changes.read.reason : undefined))
  const branches = computed(() => (branchList.read.kind === 'read' ? branchList.read.info : undefined))
  const branchReason = computed(() => (branchList.read.kind === 'failed' ? branchList.read.reason : undefined))
  const worktrees = computed(() => trees.worktrees)
  const present = computed(() => worktrees.value.filter((tree) => tree.state?.kind !== 'missing'))
  const operation = computed(() => checkout.checkout?.operation)
  return { working, workingReason, branches, branchReason, worktrees, present, operation }
}
