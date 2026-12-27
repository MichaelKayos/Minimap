<script setup lang="ts">
/** Der Kopf des Backlogs (azure-devops/03): Verbindung, Stand, laufender Abruf und die Dateien, die er stehen ließ. */
import { computed } from 'vue'
import type { AzureConnection } from '../../../../shared/azure-devops/connection'
import { currentLocale } from '../../composables/use-i18n'
import { useAzureMessages } from '../../composables/use-azure-messages'
import { useAzureBacklogStore } from '../../stores/azure-backlog'
import { useAzureBacklogListStore } from '../../stores/azure-backlog-list'
import LoadingNotice from '../ui/LoadingNotice.vue'
import AzureReason from './AzureReason.vue'

/** Ohne `connection`, wenn die Seite sie schon darüber nennt. */
defineProps<{ connection?: AzureConnection }>()
const t = useAzureMessages()
const store = useAzureBacklogStore()
const list = useAzureBacklogListStore()

const number = (value: number): string => value.toLocaleString(currentLocale())
/** Mit gewähltem Team zählt nur, was zu ihm gehört. */
const counted = computed(() => {
  if (!list.team) return store.state
  const { items } = list.tree
  return { items: items.length, edited: items.filter(({ edited }) => edited).length }
})
const fetched = computed(() => {
  const { state } = store
  if (!state) return undefined
  if (!state.fetched) return state.items ? t.value.azureDevOps.neverHere : t.value.azureDevOps.never
  const at = new Date(state.fetched.at)
  const time = at.toLocaleString(currentLocale(), { dateStyle: 'short', timeStyle: 'short' })
  return `${t.value.azureDevOps.asOf} ${time}`
})
const progress = computed(() => {
  const { fetching, of } = t.value.azureDevOps
  const total = store.running?.total
  return total === undefined ? fetching : `${fetching} · ${number(store.running?.done ?? 0)} ${of} ${number(total)}`
})
</script>

<template>
  <p class="stand">
    <span v-if="connection">{{ connection.organization }} / {{ connection.project }}</span>
    <span v-if="fetched">{{ fetched }}</span>
    <span v-if="store.state?.fetched?.incomplete" class="incomplete">{{ t.azureDevOps.incomplete }}</span>
    <span v-if="store.state && (store.state.fetched || store.state.items)"
      >{{ number(counted?.items ?? 0) }} {{ t.azureDevOps.open }}</span
    >
    <span v-if="counted?.edited">{{ number(counted.edited) }} {{ t.azureDevOps.keptReasons.edited }}</span>
  </p>
  <LoadingNotice v-if="store.running" :label="progress" />
  <AzureReason v-if="store.reason" :reason="store.reason" />
  <section v-if="store.result?.kept.length" class="kept" :aria-label="t.azureDevOps.left">
    <p role="status">{{ t.azureDevOps.left }} · {{ number(store.result.kept.length) }}</p>
    <ul>
      <li v-for="{ file, why } in store.result.kept" :key="file">
        <code>{{ file }}</code> {{ t.azureDevOps.keptReasons[why] }}
      </li>
    </ul>
  </section>
</template>

<style scoped>
.stand {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 6px;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-m);
}
.stand span {
  overflow-wrap: anywhere;
}
.stand span:not(:last-child)::after {
  margin-inline-start: 6px;
  color: var(--muted);
  content: '·';
}
.stand .incomplete {
  color: var(--red);
}
.kept p {
  margin: 0;
}
.kept ul {
  max-height: 30vh;
  margin: 4px 0 0;
  padding: 0;
  overflow-y: auto;
  color: var(--muted);
  list-style: none;
}
.kept code {
  color: var(--text);
  font-family: var(--mono);
}
</style>
