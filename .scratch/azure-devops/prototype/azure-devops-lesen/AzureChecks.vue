<script setup lang="ts">
/** Policies, Pipeline-Läufe und externe Status eines Azure-PRs, abgerufen auf Klick. */
import { computed, onUnmounted, ref } from 'vue'
import { currentLocale } from '@src/renderer/src/composables/use-i18n'
import { usePrMessages } from '@src/renderer/src/composables/use-pr-messages'
import LoadingNotice from '@src/renderer/src/components/ui/LoadingNotice.vue'
import { fetchedAt, type Check, type Checks } from './daten'
import { useTexte } from './texte'

const props = defineProps<{ checks: Checks }>()
const t = useTexte()
const messages = usePrMessages()
const groups = computed(() => [
  { key: 'policies', title: t.value.policies, rows: props.checks.policies },
  { key: 'runs', title: t.value.runs, rows: props.checks.runs },
  { key: 'external', title: t.value.external, rows: props.checks.external }
])
const bad = ['rejected', 'failed', 'broken']
const calm = ['approved', 'succeeded', 'notApplicable']
function tone(row: Check) {
  if (bad.includes(row.state)) return 'failed'
  return row.required && !calm.includes(row.state) ? 'attention' : ''
}
const resultTone = computed(() => ({ passed: '', open: 'attention', unknown: 'attention', failed: 'failed' }))
const busy = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
function load() {
  busy.value = true
  timer = setTimeout(() => (busy.value = false), 2500)
}
function cancel() {
  clearTimeout(timer)
  busy.value = false
}
onUnmounted(cancel)
const time = computed(() => fetchedAt.toLocaleString(currentLocale(), { dateStyle: 'short', timeStyle: 'short' }))
</script>

<template>
  <section>
    <div class="pr-row">
      <h2>{{ t.checks }}</h2>
      <span class="pr-muted">{{ t.state }} {{ time }}</span>
      <button v-if="busy" class="button" @click="cancel">{{ t.cancel }}</button>
      <button v-else class="button" @click="load">{{ t.fetchChecks }}</button>
    </div>
    <LoadingNotice v-if="busy" :label="messages.pullRequests.loading" />
    <p :class="resultTone[checks.result]">{{ t.results[checks.result] }}</p>
    <template v-for="group in groups" :key="group.key">
      <h3>{{ group.title }}</h3>
      <p v-if="!group.rows.length" class="pr-muted">{{ t.emptyGroup }}</p>
      <ul v-else>
        <li v-for="row in group.rows" :key="row.name">
          <span
            >{{ row.name }}<small v-if="row.detail">{{ row.detail }}</small></span
          >
          <span :class="tone(row)"
            ><template v-if="group.key === 'policies'">{{ row.required ? t.required : t.optional }} · </template
            >{{ t.checkStates[row.state] }}</span
          >
        </li>
      </ul>
    </template>
  </section>
</template>

<style scoped>
.pr-row h2 {
  margin-right: auto;
}
h3 {
  margin: 16px 0 4px;
}
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 2px 12px;
  padding: 8px 0;
  overflow-wrap: anywhere;
  border-top: 1px solid var(--line);
}
.attention {
  color: var(--amber);
}
.failed {
  color: var(--red);
}
</style>
