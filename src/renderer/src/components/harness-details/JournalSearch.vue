<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { useHarnessMessages } from '../../composables/use-harness-messages'
import { api } from '../../app/api'
import { nextTick, onMounted, useTemplateRef } from 'vue'
import { type TurnHit, type TurnQuery, type SearchPage } from '../../../../shared/harness/search'
import type { Turn } from '../../../../shared/harness/turns'
import { useSessionsStore } from '../../stores/sessions'
import { maskText } from '../../../../shared/util/mask-secrets'
import JournalMatch from './JournalMatch.vue'
import JournalResults from './JournalResults.vue'
const props = defineProps<{ initial: string; file: string; session: string }>()
const messages = useHarnessMessages()
const c = computed(() => messages.value.harnessDetails)

const sessions = useSessionsStore()
const text = ref(props.initial)
const path = ref(props.file)
const source = ref<TurnQuery['source']>('all')
const sources = ['all', 'input', 'output', 'diff'] as const
const sourceLabels = computed(() => ({ ...c.value, all: c.value.anySource }))
const scope = ref(props.session)
const since = ref('')
const until = ref('')
const page = shallowRef<SearchPage>()
const query = shallowRef<TurnQuery>()
const problem = ref('')
const loading = ref(false)
const opened = shallowRef<{ hit: TurnHit; turn: Turn }>()
const list = useTemplateRef<HTMLElement>('list')
let focus: HTMLElement | undefined
let position = 0
let generation = 0
const names = computed(
  () =>
    new Map(
      (sessions.sessions ?? []).filter((s) => s.kind === 'native').map((s) => [String(s.id), maskText(s.title || s.id)])
    )
)
function reset() {
  text.value = ''
  path.value = ''
  scope.value = ''
  since.value = ''
  until.value = ''
  source.value = 'all'
}
watch(
  [text, path, scope, since, until, source],
  () => {
    generation++
    loading.value = false
    page.value = undefined
    problem.value = ''
  },
  { flush: 'sync' }
)
function date(value: string, next = false) {
  if (!value) return null
  const d = new Date(value + 'T00:00:00')
  if (next) d.setDate(d.getDate() + 1)
  return d.getTime()
}
function submit() {
  const from = date(since.value),
    end = date(until.value, true)
  if (from != null && end != null && from >= end) {
    problem.value = c.value.datesInvalid
    return
  }
  void load({
    session: scope.value,
    source: source.value,
    path: path.value,
    text: text.value,
    from,
    until: end,
    offset: 0
  })
}
async function load(input: TurnQuery) {
  const token = ++generation
  page.value = undefined
  problem.value = ''
  loading.value = true
  try {
    const result = await api.harnessDetails.search(input)
    if (token !== generation) return
    if (!result) {
      problem.value = c.value.searchError
      return
    }
    page.value = result
    query.value = input
    if (list.value) list.value.scrollTop = 0
  } catch {
    if (token === generation) problem.value = c.value.searchError
  } finally {
    if (token === generation) loading.value = false
  }
}
function move(delta: number) {
  if (query.value) void load({ ...query.value, offset: query.value.offset + delta })
}
async function inspect(hit: TurnHit, event: MouseEvent) {
  focus = event.currentTarget instanceof HTMLElement ? event.currentTarget : undefined
  position = list.value?.scrollTop ?? 0
  problem.value = ''
  loading.value = true
  const token = ++generation
  try {
    const result = await api.harnessDetails.turns({ session: hit.session, through: hit.ordinal, key: hit.key })
    if (token !== generation) return
    if (result?.detail?.key !== hit.key) {
      problem.value = c.value.noLonger
      return
    }
    opened.value = { hit, turn: result.detail }
  } catch {
    problem.value = c.value.searchError
  } finally {
    if (token === generation) loading.value = false
  }
}
async function back() {
  opened.value = undefined
  await nextTick()
  if (list.value) list.value.scrollTop = position
  focus?.focus({ preventScroll: true })
}
const selectedName = computed(() =>
  opened.value ? (names.value.get(opened.value.hit.session) ?? opened.value.hit.session) : ''
)
const offset = computed(() => query.value?.offset ?? 0)
const caption = computed(() => (query.value?.path ? c.value.fileTimeline : c.value.results))
onMounted(() => {
  if (props.initial || props.file) submit()
})
</script>
<template>
  <section class="journal">
    <div v-show="!opened" ref="list" class="journal-list">
      <h2>{{ c.investigate }}</h2>
      <p>{{ c.searchHint }}</p>
      <form class="query" @submit.prevent="submit">
        <label>{{ c.term }}<input type="search" v-model="text" maxlength="4096" /></label>
        <label>{{ c.path }}<input v-model="path" :placeholder="c.pathHint" maxlength="4096" /></label>
        <label
          >{{ c.source
          }}<select v-model="source">
            <option v-for="key in sources" :key="key" :value="key">{{ sourceLabels[key] }}</option>
          </select></label
        >
        <label
          >{{ c.session
          }}<select v-model="scope">
            <option value="">{{ c.all }}</option>
            <option v-for="[id, name] in names" :key="id" :value="id">{{ name }}</option>
          </select></label
        >
        <label>{{ c.since }}<input type="date" v-model="since" /></label>
        <label>{{ c.until }}<input type="date" v-model="until" /></label>
        <div class="actions">
          <button class="button primary" :disabled="loading">{{ c.find }}</button>
          <button type="button" class="button" @click="reset">{{ c.clear }}</button>
        </div>
      </form>
      <p v-if="problem" role="alert">{{ problem }}</p>
      <p v-if="loading" role="status">{{ c.loading }}</p>
      <JournalResults
        v-if="page"
        :page="page"
        :caption="caption"
        :names="names"
        :loading="loading"
        :offset="offset"
        @move="move"
        @inspect="inspect"
      />
    </div>
    <JournalMatch v-if="opened" :turn="opened.turn" :hit="opened.hit" :name="selectedName" @back="back" />
  </section>
</template>
<style scoped>
.journal,
.journal-list {
  min-height: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
}
.journal-list {
  display: block;
  overflow: auto;
  padding: 20px clamp(14px, 4cqw, 52px);
}
.query {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  align-items: end;
  max-width: 1070px;
}
.actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.query label:nth-child(2) {
  grid-column: span 2;
}
@container (max-width:820px) {
  .query {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .query label:nth-child(2) {
    grid-column: auto;
  }
}
@container (max-width:420px) {
  .query {
    grid-template-columns: minmax(0, 1fr);
  }
}
.query label {
  display: grid;
  gap: 6px;
  min-width: 0;
}
.query input,
.query select {
  min-width: 0;
  width: 100%;
  height: 34px;
  background: var(--inset);
  color: var(--text);
  border: 1px solid var(--field-line);
  padding: 6px;
  border-radius: var(--radius-m);
  font: inherit;
}
h2 {
  font-size: 16px;
  margin: 0;
}
p {
  color: var(--muted);
  line-height: 1.55;
}
</style>
