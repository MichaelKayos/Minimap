import { computed, onMounted, reactive, shallowRef, watch } from 'vue'
import type { LineCommit } from '../../../shared/git/history'
import type { WorkingState } from '../../../shared/git/working-changes'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import { projectReview, sinceVisit } from '../frame/project-summary'
import { useEnvironmentStore } from '../stores/environment'
import { useGitBranchStore } from '../stores/git-branch'
import { useGitCheckoutStore } from '../stores/git-checkout'
import { useSessionsStore } from '../stores/sessions'
import { useSettingsStore } from '../stores/settings'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { useWorktreesStore } from '../stores/worktrees'
import { latest } from '../util/latest'
import { useDomEvent } from './use-dom-event'

/** Eine kurze, lokale Vorschau. Die Git-Leiste behält ihre eigene Seitengröße und Auswahl. */
function useProjectGit() {
  const branch = useGitBranchStore()
  const checkout = useGitCheckoutStore()
  const working = shallowRef<WorkingState>()
  const commits = shallowRef<LineCommit[]>()
  const next = latest()
  let focused = false

  function refresh() {
    if (!focused || document.hidden) return
    const current = next()
    void api.gitBar
      .workingState()
      .then((result) => {
        if (current()) working.value = result.ok ? result : undefined
      })
      .catch((error) => {
        if (current()) working.value = undefined
        reportError('Projektänderungen lesen', error)
      })
    void api.gitBar
      .history({ count: 10 })
      .then((result) => {
        if (current()) commits.value = result.ok ? result.line : undefined
      })
      .catch((error) => {
        if (current()) commits.value = undefined
        reportError('Projektverlauf lesen', error)
      })
  }
  function focus() {
    focused = document.hasFocus()
    refresh()
  }
  onMounted(focus)
  useDomEvent('window', 'focus', focus)
  useDomEvent('window', 'blur', () => {
    focused = false
  })
  useDomEvent('document', 'visibilitychange', focus)
  watch([() => branch.branch, () => checkout.checkout], refresh)
  return {
    branch: computed(() => (working.value ? working.value.branch : branch.branch)),
    changes: computed(() => working.value?.changes),
    commits
  }
}

/** Nur im Dashboard einhängen. Die Listen und der Vergleichspunkt gehören dem ganzen Ordnerfenster. */
export function useProjectSummary() {
  const environment = useEnvironmentStore()
  const settings = useSettingsStore()
  const sessions = useSessionsStore()
  const board = useWorkflowStateStore()
  const worktrees = useWorktreesStore()
  const git = useProjectGit()
  const path = computed(() => environment.environment?.path)
  const since = computed(() => (path.value ? settings.values.projectVisits[path.value] : undefined))
  function markSeen() {
    if (path.value) settings.setEntry('projectVisits', path.value, Date.now())
  }
  return reactive({
    sessions: computed(() => sessions.inRaster),
    reviews: computed(() => projectReview(board.config, board.snapshot?.tickets)),
    ...git,
    since,
    recentSessions: computed(() => sinceVisit(since.value, sessions.inRaster, (s) => s.lastActivity)),
    recentWorktrees: computed(() => sinceVisit(since.value, worktrees.worktrees, (w) => w.since)),
    recentCommits: computed(() => sinceVisit(since.value, git.commits.value, (c) => c.time)),
    markSeen
  })
}
