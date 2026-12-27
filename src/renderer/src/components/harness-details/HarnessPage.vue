<script setup lang="ts">
import { computed, ref, shallowRef, useTemplateRef } from 'vue'
import { useHarnessMessages } from '../../composables/use-harness-messages'
import type { Turn } from '../../../../shared/harness/turns'
import { useInvestigation } from '../../composables/use-investigation'
import { usePageHeading } from '../../composables/use-page-heading'
import { useTurnLog } from '../../composables/use-turn-log'
import LogPreferences from './LogPreferences.vue'
import RunControls from './RunControls.vue'
import RunHistory from './RunHistory.vue'
import JournalSearch from './JournalSearch.vue'
import JournalStorage from './JournalStorage.vue'
import RunExplorer from './RunExplorer.vue'
import type { RunView } from '../../../../shared/harness/trace'
import { logLimit } from '../../../../shared/harness/turns'
import { maskText } from '../../../../shared/util/mask-secrets'
const props = defineProps<{ hidden?: boolean }>()
defineEmits<{ back: [] }>()
const messages = useHarnessMessages()
const c = computed(() => messages.value.harnessDetails)
usePageHeading(useTemplateRef<HTMLElement>('title'))
const view = ref<'runs' | 'search' | 'storage'>('runs')
const { sessions, scope, through, page, terminal, log, detail, frozen, changed, failed, inspect, follow, reload } =
  useTurnLog(() => !!props.hidden || view.value !== 'runs')
const initial = ref('')
const file = ref('')
const searchKey = ref(0)
const loadError = computed(() => failed.value && view.value === 'runs')
const browsing = computed(() => view.value === 'runs')
function invalidate() {
  searchKey.value++
  baseline.value = undefined
  initial.value = ''
  file.value = ''
  follow()
}
const baseline = shallowRef<Turn>()
const guide = computed(() => (log.value ? c.value.guide : ''))
const rolling = ref(false)
const panel = ref<RunView>('trace')
function openSearch(id: string, landing: 'file' | 'search') {
  initial.value = landing === 'search' ? id : ''
  file.value = landing === 'file' ? id : ''
  searchKey.value++
  view.value = 'search'
}
useInvestigation().receive(
  'harnessDetails',
  () => !props.hidden,
  (id, landing) => {
    if (landing !== 'session') return openSearch(id, landing)
    view.value = 'runs'
    panel.value = 'trace'
    rolling.value = true
    if (scope.value === id) follow()
    else scope.value = id
  }
)
const full = computed(() => !!scope.value && rolling.value)
const logTitle = computed(() => (scope.value ? c.value.sessionLog : c.value.log))
function latest() {
  rolling.value = false
  if (through.value) page()
}
const searchSession = computed(() => (initial.value || file.value || terminal.value ? '' : scope.value))
const collapsed = ref(false)
const rows = computed(() => log.value?.rows.slice(0, rolling.value ? logLimit : 5) ?? [])
const current = computed(() => log.value?.rows.find((row) => row.key === detail.value?.key))
const missing = computed(() => frozen.value && !current.value)
const updateNotice = computed(() => {
  if (missing.value) return c.value.gone
  if (!frozen.value) return ''
  if (current.value?.revision !== detail.value?.revision) return c.value.updated
  return changed.value ? c.value.changed : ''
})
const hint = computed(() =>
  terminal.value ? c.value.terminal : rows.value.some((row) => row.at === null) ? c.value.legacy : ''
)
const limit = computed(() => (rolling.value && !scope.value ? (log.value?.more ? c.value.more : c.value.limit) : ''))
const mode = computed(() => (frozen.value ? c.value.pinned : through.value ? c.value.sessionLog : c.value.live))
const titleText = computed(() => (log.value ? c.value.empty : c.value.loading))
function label(id: string) {
  const name = sessions.value.find((item) => item.id === id)?.title
  return name ? maskText(name) : id
}
function date(at: number | null) {
  return at === null
    ? c.value.undated
    : new Date(at).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' })
}
</script>
<template>
  <section class="harness" :class="{ collapsed }">
    <header>
      <button class="button small" @click="$emit('back')">{{ c.back }}</button>
      <h1 ref="title" tabindex="-1">{{ c.title }}</h1>
      <button class="button small" :aria-pressed="browsing" @click="view = 'runs'">{{ c.log }}</button>
      <button class="button small" :aria-pressed="view === 'search'" @click="view = 'search'">
        {{ c.investigate }}
      </button>
      <button class="button small" :aria-pressed="view === 'storage'" @click="view = 'storage'">{{ c.manage }}</button>
      <button
        v-show="browsing"
        class="button small collapse"
        :aria-expanded="!collapsed"
        @click="collapsed = !collapsed"
      >
        {{ c.log }} · {{ rows.length }}
      </button>
      <LogPreferences :terminal="terminal" />
      <select v-show="browsing" v-model="scope" :aria-label="c.session">
        <option value="">{{ c.all }}</option>
        <option v-for="s in sessions" :key="s.id" :value="s.id">{{ label(s.id) }}</option>
      </select>
    </header>
    <JournalSearch v-if="view === 'search'" :key="searchKey" :initial="initial" :file="file" :session="searchSession" />
    <JournalStorage v-if="view === 'storage'" @changed="invalidate" />
    <div v-if="loadError" role="alert">
      {{ c.error }} <button class="button small" @click="reload">{{ c.retry }}</button>
    </div>
    <div v-show="browsing" class="layout">
      <RunHistory
        v-model="rolling"
        :rows="rows"
        :through="through"
        :hint="hint"
        :limit="limit"
        :missing="missing"
        :log-title="logTitle"
        :label="label"
        :date="date"
        :selected="detail?.key"
        :full="full"
        @inspect="inspect"
        @latest="latest"
        @page="page"
      />
      <main>
        <RunControls
          v-if="detail"
          v-model="frozen"
          :mode="mode"
          :update-notice="updateNotice"
          :missing="missing"
          @follow="follow"
          @reload="reload"
        />
        <RunExplorer
          v-if="detail"
          :baseline="baseline"
          @baseline="baseline = $event"
          :rows="rows"
          v-model:panel="panel"
          :session="scope"
          :terminal="terminal"
          @inspect="inspect"
          :turn="detail"
          :frozen="frozen"
          :name="label(detail.session)"
          :date="date(detail.at)"
          @freeze="frozen = true"
        />
        <div v-else-if="!failed" class="empty">
          <h2>{{ titleText }}</h2>
          <p>{{ guide }}</p>
        </div>
      </main>
    </div>
  </section>
</template>
<style scoped>
.harness {
  container-type: inline-size;
  height: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;
  color: var(--text);
  background: var(--surface);
  font-size: var(--text-s);
}
header [aria-pressed='true'] {
  color: var(--accent);
  background: var(--selected);
}
header {
  display: flex;
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
}
header,
[role='alert'] {
  padding: 14px 20px;
  border-bottom: 1px solid var(--line);
}
h1 {
  font-size: 16px;
  margin: 0;
}
select {
  max-width: min(100%, 360px);
  margin-left: auto;
  background: var(--inset);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 7px;
  padding: 7px;
}
.layout {
  display: grid;
  grid-template-columns: clamp(240px, 27%, 340px) minmax(0, 1fr);
  flex: 1;
  min-height: 0;
}
main {
  overflow: auto;
}
.controls {
  margin-bottom: 20px;
}
.controls span {
  flex: 1;
  color: var(--muted);
}
.controls b,
.active {
  color: var(--accent);
}
.failed {
  color: var(--danger);
}
main {
  padding: clamp(16px, 3cqw, 42px);
}
.empty {
  padding: 12% 0;
  text-align: center;
}
.collapse {
  display: none;
}
@container (max-width:740px) {
  .collapse {
    display: block;
  }
  .collapsed aside {
    display: none;
  }
  .collapsed .layout {
    grid-template-rows: minmax(0, 1fr);
  }
  header {
    gap: 6px;
    padding: 8px 12px;
  }

  main {
    padding: 10px 12px;
  }
  .layout {
    grid-template-columns: 100%;
    grid-template-rows: auto minmax(0, 1fr);
  }
  select {
    margin-left: 0;
  }
}
</style>
