<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import type { GitDiffTarget } from '../../../../shared/git/git-bar'
import { useInvestigation } from '../../composables/use-investigation'
import { useGitCenter } from '../../composables/use-git-center'
import { useGitCenterMessages } from '../../composables/use-git-center-messages'
import { repositoryScope, type HistoryScope } from '../../../../shared/git/explore'
import type { CenterTool } from '../../git-bar/center-tools'
import { referenceLabel } from '../../git-bar/center-references'
import GitCenterTools from './GitCenterTools.vue'
import GitCenterFilters from './GitCenterFilters.vue'
import GitCenterExtras from './GitCenterExtras.vue'
import GitCenterActions from './GitCenterActions.vue'
import GitCenterAdmin from './GitCenterAdmin.vue'
import GitCenterRecovery from './GitCenterRecovery.vue'
import GitTreeCompare from './GitTreeCompare.vue'
import GitCenterHealth from './GitCenterHealth.vue'
import GitCenterRequests from './GitCenterRequests.vue'
import GitCenterEdit from './GitCenterEdit.vue'
import { useGitBarStore } from '../../stores/git-bar'
import GitCenterInspector from './GitCenterInspector.vue'
import GitCenterChanges from './GitCenterChanges.vue'
import GitCenterRefs from './GitCenterRefs.vue'
import GitCenterGraph from './GitCenterGraph.vue'
defineEmits<{ back: [] }>()
const messages = useGitCenterMessages()
const t = computed(() => messages.value.gitBar)
const c = computed(() => messages.value.gitCenter)
const bar = useGitBarStore()

const {
  snapshot,
  working,
  branches,
  branchReason,
  workingReason,
  history,
  failed,
  busy,
  refresh,
  selection,
  select,
  target,
  reset,
  more,
  limited,
  scope,
  catalog,
  filter,
  shown,
  rows,
  activeIndex,
  applyScope: changeHistory,
  revealSelection,
  query,
  pinned
} = useGitCenter()
const tool = ref<CenterTool>()
const problem = computed(() =>
  failed.value
    ? c.value.readError(c.value.title, t.value.reasons.git)
    : workingReason.value
      ? t.value.reasons[workingReason.value]
      : undefined
)
const inspector = useTemplateRef<HTMLElement>('inspector')
const outside = computed(() => selection.value && activeIndex.value < 0 && !tool.value)
const graph = useTemplateRef<InstanceType<typeof GitCenterGraph>>('graph')
const ready = computed(() =>
  snapshot.value && working.value ? { history: snapshot.value.history, state: working.value } : undefined
)
const branchLabel = computed(() => working.value?.branch ?? (working.value ? t.value.detached : ''))
const base = computed(() =>
  selection.value?.read.kind === 'read' ? selection.value.read.details.parents[0] : undefined
)
async function reveal() {
  const index = await revealSelection()
  graph.value?.focusRow(index)
}
function openCommit(hash: string, event: MouseEvent) {
  tool.value = undefined
  void select(hash)
  if (event.detail === 0) inspector.value?.focus()
}
function completeTool() {
  tool.value = undefined
  void refresh()
}
const hasMore = computed(() => history.value?.more)
const olderLabel = computed(() => (limited.value ? c.value.limited : t.value.history.olderLoad))
const historyTitle = computed(() =>
  snapshot.value?.scope.ref === 'all'
    ? c.value.all
    : t.value.history.label(referenceLabel(snapshot.value?.scope.ref ?? 'HEAD'))
)
const noResults = computed(() => (rows.value.length ? c.value.empty(rows.value.length) : c.value.noHistory))
function applyScope(value: HistoryScope) {
  tool.value = undefined
  void changeHistory(value)
}
function browse(name: string, path = '') {
  applyScope({ ...repositoryScope(), ref: name, path })
}
function compareTrees(base: string, tip: string) {
  tool.value = { kind: 'compare', base, tip }
  inspector.value?.focus()
}
function compare() {
  const chosen = selection.value?.hash
  tool.value = {
    kind: 'compare',
    base: pinned.value || base.value || 'HEAD',
    tip: chosen || (scope.value.ref === 'all' ? '' : scope.value.ref)
  }
}
const refreshLabel = computed(() => (busy.value ? t.value.loading : c.value.refresh))
function showFile(file: GitDiffTarget) {
  tool.value = undefined
  reset()
  target.value = file
}
useInvestigation().receive(
  'gitControlCenter',
  () => !!ready.value,
  (hash) => browse(hash)
)
</script>

<template>
  <section class="git-center">
    <header>
      <button class="button small" @click="$emit('back')">{{ c.back }}</button>
      <h1>{{ c.title }}</h1>
      <strong class="truncate" :title="branchLabel">{{ c.current }} · {{ branchLabel }}</strong>
      <button class="button small" :aria-pressed="bar.open" @click="bar.toggle">{{ t.toggle }}</button>
      <button class="button small" :disabled="busy" @click="refresh">{{ refreshLabel }}</button>
    </header>
    <GitCenterHealth v-if="working" :working="working" :branches="branches" @open="showFile" @browse="browse" />
    <p v-if="problem" role="alert">
      {{ problem }} <button class="button small" @click="refresh">{{ t.retry }}</button>
    </p>
    <div v-else-if="ready" class="panels">
      <aside>
        <GitCenterChanges :working="ready.state" :target="target" @open="showFile" />
        <GitCenterExtras @open="showFile" @ignored="tool = { kind: 'ignored' }" />
        <GitCenterRequests :revision="scope.ref" :branch="ready.state.branch" />
        <GitTreeCompare :head="ready.state.head" @compare="compareTrees" />
        <GitCenterRecovery :working="ready.state" @browse="browse" @refresh="refresh" />
        <GitCenterAdmin :working="ready.state" :catalog="catalog" @refresh="refresh" />
        <GitCenterRefs
          :active="scope.ref"
          :catalog="catalog"
          :branches="branches"
          :reason="branchReason"
          @retry="refresh"
          @browse="browse"
        />
      </aside>
      <section ref="logPane" class="log">
        <h2>{{ historyTitle }}</h2>
        <input v-model="query" type="search" class="git-mono-input" :placeholder="c.search" :aria-label="c.search" />
        <GitCenterFilters :scope="scope" :catalog="catalog" @apply="applyScope" @compare="compare" />
        <p v-if="!ready.history.ok" role="alert">
          {{ c.readError(t.history.title, t.reasons[ready.history.reason]) }}
          <button class="button small" @click="refresh">{{ t.retry }}</button>
        </p>
        <p v-else-if="!shown.length" role="status">{{ noResults }}</p>
        <GitCenterGraph
          ref="graph"
          :head="ready.state.head"
          :shown="shown"
          :filter="filter"
          :active-index="activeIndex"
          @open="openCommit"
        />
        <button v-if="hasMore" class="button small" :disabled="busy" @click="more">
          {{ olderLabel }}
        </button>
      </section>
      <section
        ref="inspector"
        class="inspector"
        tabindex="-1"
        :aria-label="c.inspect"
        @keydown.esc="graph?.focusRow(activeIndex)"
      >
        <p v-if="outside" role="status">
          {{ c.outside }} <button class="button small" @click="reveal">{{ c.reveal }}</button>
        </p>
        <GitCenterTools
          v-if="tool"
          :key="JSON.stringify(tool)"
          :tool="tool"
          :refs="catalog.names"
          @close="tool = undefined"
          @done="completeTool"
          @history="(path, hash) => browse(hash, path)"
        />
        <template v-else>
          <GitCenterEdit :working="ready.state" :hash="selection?.hash" @refresh="refresh" />
          <GitCenterActions
            :hash="selection?.hash"
            :head="ready.state.head"
            :target="target"
            :pinned="pinned"
            @pin="pinned = $event"
            @compare="compare"
            @tool="tool = $event"
            @history="(path, hash) => browse(hash, path)"
          />
          <GitCenterInspector
            @refresh="refresh"
            :selection="selection"
            :target="target"
            :base="base"
            :unborn="ready.state.head === null"
            @open="target = $event"
            @retry="select"
          />
        </template>
      </section>
    </div>
    <p v-else role="status">{{ t.loading }}</p>
  </section>
</template>
<style scoped>
.git-center,
.inspector {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  flex: 1;
}
.git-center {
  container-type: inline-size;
  font-size: var(--text-m);
  height: 100%;
  overflow: hidden;
}
header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--line);
  flex-wrap: wrap;
}
h1,
h2 {
  font-size: var(--text-m);
  margin: 0;
}
header strong {
  flex: 1;
  color: var(--muted);
  font-family: var(--mono);
}
.panels {
  display: grid;
  grid-template-columns: minmax(190px, 23%) minmax(280px, 34%) minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  flex: 1;
  min-height: 0;
}
aside,
.log {
  overflow: auto;
  min-width: 0;
}
aside,
.log {
  border-right: 1px solid var(--line);
  padding-bottom: 12px;
}

.inspector {
  overflow: auto;
  overflow-wrap: anywhere;
  padding-top: 8px;
}
@container (max-width:820px) {
  .panels {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
    grid-template-rows: minmax(0, 1fr) minmax(0, 1fr);
  }
  .inspector {
    grid-column: 1/-1;
    border-top: 1px solid var(--line);
  }
}
</style>
<style>
.git-center {
  h2 {
    font-size: var(--text-m);
  }
  h2,
  summary,
  aside p,
  .log > p,
  .inspector > p,
  .row,
  label {
    display: block;
    padding: 8px 12px;
    margin: 0;
    overflow-wrap: anywhere;
  }
  summary {
    display: list-item;
    cursor: pointer;
    font-weight: 600;
    border-top: 1px solid var(--line);
  }
  .git-mono-input {
    width: calc(100% - 24px);
    margin: 0 12px;
  }
  .graph-list {
    position: relative;
  }
  .row {
    width: 100%;
    text-align: left;
    color: inherit;
    background: transparent;
    font: inherit;
    border: 0;
    cursor: pointer;
  }
  .row:hover,
  summary:hover {
    background: var(--hover);
  }
  .row[aria-current='true'],
  .row[aria-pressed='true'] {
    background: var(--selected);
  }
  .tree,
  aside p {
    padding: 6px 12px;
    overflow-wrap: anywhere;
  }
  .path,
  .path summary {
    font: var(--text-s) var(--mono);
    color: var(--muted);
  }
  .path summary {
    padding: 4px 0;
    border: 0;
  }
  .row .row-arrow {
    float: right;
    width: 14px;
    height: 14px;
    color: var(--muted);
  }
  .row strong {
    font-weight: 600;
  }
  .row:focus-visible,
  summary:focus-visible,
  .inspector:focus-visible {
    outline-offset: -2px;
  }
  .row[aria-pressed='true'] {
    box-shadow: inset 3px 0 var(--text);
  }
  .row[aria-pressed='true'] .row-arrow {
    color: var(--text);
  }
  .row small {
    line-height: 1.45;
  }
  .log h2,
  aside h2 {
    padding-block: 12px;
  }
  .log > label {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--muted);
  }
  .log > label input {
    margin: 0;
  }
  .log > .button,
  .inspector > .details > .button {
    margin: 8px 12px;
  }
  small {
    display: block;
    font-size: var(--text-s);
    font-family: var(--mono);
    margin-top: 3px;
    color: var(--muted);
  }
}
</style>
