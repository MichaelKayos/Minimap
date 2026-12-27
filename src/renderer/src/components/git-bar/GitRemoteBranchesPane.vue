<script setup lang="ts">
/**
 * Tabelle der Remote-Branches auf `origin` in einem Feld (git-integration/11,
 * I6, I18, I19, I25): zeigt Stand des letzten Fetch, den lokalen Branch, der
 * ihm folgt, den letzten Commit mit Autor, „Auschecken“ (`git switch --track`,
 * wenn es keinen lokalen gibt), „Löschen“ (nur bei überprüfbarem Schutz des Standardbranches) und „Fetch“.
 */
import { computed, onMounted } from 'vue'
import type { PaneId } from '../../../../shared/pane'
import type { RemoteBranchInfo } from '../../../../shared/git/branches'
import { useMessages } from '../../composables/use-i18n'
import { useOverlayPane } from '../../composables/use-overlay-pane'
import { branchOutcomeText, remoteDelete, trackingLocalBranch } from '../../git-bar/branch-rules'
import { formatFetchedStand } from '../../git-bar/sync-rules'
import { useGitActionsStore } from '../../stores/git-actions'
import { useGitBarStore } from '../../stores/git-bar'
import { useGitBranchesStore } from '../../stores/git-branches'
import { useGitSyncStore } from '../../stores/git-sync'
import { formatTime, formatWhen } from '../../util/format'
import PaneActions from '../frame/PaneActions.vue'
import LoadingNotice from '../ui/LoadingNotice.vue'
import GitOutcomeBanner from './GitOutcomeBanner.vue'
import GitRunBar from './GitRunBar.vue'
import '../frame/pane-bar.css'

const props = defineProps<{ pane: PaneId }>()

const t = useMessages()
const bar = useGitBarStore()
const branches = useGitBranchesStore()
const sync = useGitSyncStore()
const actions = useGitActionsStore()
const { handle, active } = useOverlayPane(() => props.pane)
const busy = computed(() => !!actions.running)
const info = computed(() => (branches.read.kind === 'read' ? branches.read.info : undefined))
const countText = computed(() => (info.value ? t.value.gitBranches.remote.count(info.value.remote.length) : undefined))
const branchOutcome = computed(() => {
  const now = branches.outcome
  return now ? { word: branchOutcomeText(now.reason), detail: now.gitMessage } : undefined
})
const rows = computed(() =>
  (info.value?.remote ?? []).map((remote) => {
    const local = info.value ? trackingLocalBranch(info.value.local, remote.name) : undefined

    return {
      remote,
      localName: local?.name,
      showCheckout: !local,
      commitInfo: commitSummary(remote),
      ...remoteDelete(remote, info.value?.defaultRemote, busy.value)
    }
  })
)
const statusMessage = computed(() => {
  if (branches.read.kind === 'failed') return t.value.gitBar.reasons[branches.read.reason]
  if (branches.read.kind === 'read' && rows.value.length === 0) return t.value.gitBranches.remote.empty
  return undefined
})
const fetchedText = computed(() => formatFetchedStand(sync.fetchedAt))
const fetchedTitle = computed(() => (sync.fetchedAt === null ? undefined : formatTime(sync.fetchedAt)))

onMounted(() => {
  if (branches.read.kind !== 'read') void branches.load()
  if (sync.fetchedAt === null) void sync.loadSyncInfo()
})

function commitSummary(remote: RemoteBranchInfo): string {
  return `${formatWhen(remote.time)} · ${remote.author}`
}

function checkout(name: string): void {
  if (busy.value) return
  void branches.checkoutRemote(name)
}
</script>

<template>
  <div class="pane-shell">
    <header class="bar" :class="{ 'active-pane': active }" v-bind="handle">
      <div class="identity">
        <h1 class="title truncate">{{ t.gitBranches.remote.title }}</h1>
        <p class="facts inline-facts">
          <span class="fact mono">{{ t.gitBranches.remote.remoteName }}</span>
          <span v-if="countText" class="fact">{{ countText }}</span>
          <span class="fact" :title="fetchedTitle">{{ fetchedText }}</span>
        </p>
      </div>
      <div class="bar-actions">
        <button type="button" class="button small" data-action="fetch" :disabled="busy" @click="branches.fetchRemote()">
          {{ t.gitBranches.remote.fetch }}
        </button>
        <PaneActions :pane="pane" />
      </div>
    </header>
    <GitRunBar v-if="!bar.open" />

    <div class="content">
      <button
        v-if="info?.manager"
        class="button small quiet"
        data-action="manage-branches"
        type="button"
        @click="branches.manageBranches()"
      >
        {{ t.gitBranches.remote.manage + info.manager.host }} ↗
      </button>
      <GitOutcomeBanner
        v-if="branchOutcome"
        class="pane-outcome"
        role="alert"
        :word="branchOutcome.word"
        :detail="branchOutcome.detail"
        @dismiss="branches.clearOutcome()"
      />

      <LoadingNotice v-if="branches.read.kind === 'reading'" class="placeholder" :label="t.gitBar.loading" />
      <p v-else-if="statusMessage" class="placeholder">{{ statusMessage }}</p>
      <table v-else class="branch-table">
        <thead>
          <tr>
            <th>{{ t.gitBranches.remote.columns.branch }}</th>
            <th>{{ t.gitBranches.remote.columns.local }}</th>
            <th>{{ t.gitBranches.remote.columns.lastCommit }}</th>
            <th class="actions-col">
              <span class="visually-hidden">{{ t.gitBranches.remote.columns.actions }}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.remote.name" :data-remote-branch="row.remote.name">
            <td class="mono name" :title="`origin/${row.remote.name}`">{{ row.remote.name }}</td>
            <td class="muted" :class="{ mono: row.localName }">{{ row.localName ?? '–' }}</td>
            <td class="muted" :title="row.remote.subject">{{ row.commitInfo }}</td>
            <td class="actions-col">
              <div class="row-actions">
                <button
                  v-if="row.showCheckout"
                  type="button"
                  class="button small quiet"
                  data-action="checkout"
                  :disabled="busy"
                  @click="checkout(row.remote.name)"
                >
                  {{ t.gitBranches.remote.checkout }}
                </button>
                <button
                  type="button"
                  class="button small quiet"
                  data-action="delete"
                  :disabled="row.deleteDisabled"
                  @click="branches.deleteRemote(row.remote)"
                  :title="row.deleteTitle"
                  :aria-label="row.deleteTitle"
                >
                  {{ t.gitBranches.remote.delete }}
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.bar-actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
}

.content {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 12px 16px 24px;
}

.pane-outcome {
  margin: 0 0 12px;
}

.branch-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--text-s);
}

th,
td {
  padding: 8px 10px;
  border-bottom: 1px solid var(--line);
  text-align: left;
  vertical-align: middle;
}

th {
  color: var(--hidden);
  font-weight: 600;
}

.name {
  font-weight: 500;
}

.muted {
  color: var(--muted);
}

.actions-col {
  width: 1%;
  white-space: nowrap;
}

.row-actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
}

.placeholder {
  margin: 0;
  padding: 24px 8px;
  color: var(--muted);
}
</style>
