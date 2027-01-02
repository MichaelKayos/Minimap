import { computed, ref, shallowRef, watch, nextTick, onBeforeUnmount, useTemplateRef } from 'vue'
import { useGitCenterPosition } from '../stores/git-center-position'
import { useEnvironmentStore } from '../stores/environment'
import { HISTORY_PAGE, MAX_HISTORY_COMMITS } from '../../../shared/git/history'
import { repositoryScope, type HistoryScope } from '../../../shared/git/explore'
import type { GitDiffTarget } from '../../../shared/git/git-bar'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import { changeGroups, isShownDiff } from '../git-bar/file-rows'
import { referenceCatalog } from '../git-bar/center-references'
import { useRepositoryState } from './use-repository-state'
import { useGitSyncStore } from '../stores/git-sync'
import { useGitActionsStore } from '../stores/git-actions'
import { isVisibleAction } from '../../../shared/git/git-actions'
import { useGitBranchesStore } from '../stores/git-branches'
import { useGitBarRefresh } from './use-git-bar-refresh'
import { readGitCommit, type CommitRead } from '../stores/git-history'
import { latest } from '../util/latest'

async function readHistoryPage(count: number, scope: HistoryScope) {
  return { history: await api.gitBar.history({ count, scope: { ...scope } }), scope }
}

/** Die Seitenleiste kann unabhängig schließen und ihren eigenen Lesestand verwerfen. */
export function useGitCenter() {
  const positions = useGitCenterPosition()
  const folder = useEnvironmentStore().environment?.path ?? ''
  const saved = positions.read(folder)
  const logPane = useTemplateRef<HTMLElement>('logPane')
  const query = ref(saved?.query ?? '')
  const pinned = ref(saved?.pinned ?? '')
  const scope = shallowRef<HistoryScope>(saved?.scope ?? repositoryScope())
  const snapshot = shallowRef<Awaited<ReturnType<typeof readHistoryPage>>>()
  const catalog = shallowRef(referenceCatalog(''))
  const nextRefs = latest()
  async function loadReferences() {
    const current = nextRefs()
    try {
      const read = await api.gitBar.inspect({ kind: 'refs' })
      if (current()) catalog.value = referenceCatalog(read.ok ? read.text : '')
    } catch (error) {
      if (!current()) return
      catalog.value = referenceCatalog('')
      reportError('Git-Referenzen lesen', error)
    }
  }
  const failed = ref(false)
  const busy = ref(false)
  const count = ref(saved?.count ?? HISTORY_PAGE)
  const { working, workingReason, branches, branchReason } = useRepositoryState()
  const branchList = useGitBranchesStore()
  const next = latest()
  const nextCommit = latest()
  const selection = shallowRef<{ hash: string; read: CommitRead }>()
  const target = shallowRef<GitDiffTarget>()
  const history = computed(() => (snapshot.value?.history.ok ? snapshot.value.history : undefined))
  const rows = computed(() =>
    (history.value?.line ?? []).map((commit, block) => ({
      commit,
      block,
      onLine: true,
      expanded: !snapshot.value?.scope.firstParent,
      more: 0
    }))
  )
  const filter = computed(() => query.value.trim().toLowerCase())
  const shown = computed(() =>
    filter.value
      ? rows.value.filter(({ commit }) =>
          [commit.author, commit.hash, commit.subject, ...commit.refs].some((text) =>
            text.toLowerCase().includes(filter.value)
          )
        )
      : rows.value
  )
  const activeIndex = computed(() => shown.value.findIndex(({ commit }) => commit.hash === selection.value?.hash))
  function reset() {
    nextCommit()
    selection.value = undefined
    target.value = undefined
  }
  watch(working, (state, previous) => {
    if (!state || state.head !== previous?.head || state.branch !== previous?.branch) {
      reset()
      return
    }
    const file = target.value
    if (!file || file.kind === 'commit' || file.kind === 'stash') return
    const { conflicts, staged, unstaged } = changeGroups(state.changes)
    const files = [...conflicts, ...staged, ...unstaged]
    target.value = files.find((row) => isShownDiff(file, row.target))?.target
  })
  async function loadGraph() {
    const current = next()
    busy.value = true
    try {
      const result = await readHistoryPage(count.value, scope.value)
      if (!current()) return

      snapshot.value = result
      failed.value = false
      return result
    } catch (error) {
      if (!current()) return
      reset()
      snapshot.value = undefined
      failed.value = true
      reportError('Git-Kontrollzentrum lesen', error)
    } finally {
      if (current()) busy.value = false
    }
  }
  async function select(hash: string) {
    reset()
    const current = nextCommit()
    selection.value = { hash, read: { kind: 'reading' } }
    const read = await readGitCommit(hash)
    if (current()) selection.value = { hash, read }
  }
  function more() {
    if (count.value === MAX_HISTORY_COMMITS) {
      scope.value = { ...scope.value, skip: (scope.value.skip ?? 0) + MAX_HISTORY_COMMITS }
      count.value = HISTORY_PAGE
      if (logPane.value) logPane.value.scrollTop = 0
      void loadGraph()
      return
    }
    count.value = Math.min(MAX_HISTORY_COMMITS, count.value + HISTORY_PAGE)
    void loadGraph()
  }
  async function filterHistory(value: HistoryScope) {
    scope.value = { ...value, skip: 0 }
    count.value = HISTORY_PAGE
    if (logPane.value) logPane.value.scrollTop = 0
    return loadGraph()
  }
  async function applyScope(value: HistoryScope) {
    query.value = ''
    reset()
    const result = await filterHistory(value)
    if (!result?.history.ok) return
    const first = result.history.line[0]
    if (first?.hash.startsWith(value.ref)) void select(first.hash)
  }
  async function revealSelection() {
    query.value = ''
    const hash = selection.value?.hash
    if (hash && !rows.value.some((row) => row.commit.hash === hash))
      await filterHistory({ ...repositoryScope(), ref: hash })
    await nextTick()
    return activeIndex.value
  }
  watch(
    () => (working.value ? snapshot.value : undefined),
    async (result) => {
      if (!result || !saved) return
      const hash = saved.hash
      if (hash && result.history.ok && result.history.line.some((row) => row.hash === hash)) void select(hash)
      await nextTick()
      if (logPane.value) logPane.value.scrollTop = saved.scroll
    },
    { once: true }
  )
  onBeforeUnmount(() => {
    next()
    nextRefs()
    nextCommit()
    positions.save(folder, {
      scope: scope.value,
      query: query.value,
      count: count.value,
      pinned: pinned.value,
      hash: selection.value?.hash,
      scroll: logPane.value?.scrollTop ?? 0
    })
  })
  const sync = useGitSyncStore()
  const actions = useGitActionsStore()
  function reloadGraph() {
    void loadReferences()
    void loadGraph()
  }
  watch(
    () => actions.last,
    (last) => {
      if (!last || !isVisibleAction(last.action)) return
      void branchList.load()
      reloadGraph()
    }
  )
  const refresh = useGitBarRefresh(() => {
    void sync.loadSyncInfo()
    reloadGraph()
  })
  return {
    workingReason,
    branchReason,
    pinned,
    query,
    scope,
    catalog,
    filter,
    shown,
    rows,
    activeIndex,
    applyScope,
    revealSelection,
    snapshot,
    working,
    branches,
    history,
    failed,
    busy,
    refresh,
    selection,
    select,
    target,
    reset,
    more,
    limited: computed(() => count.value >= MAX_HISTORY_COMMITS)
  }
}
