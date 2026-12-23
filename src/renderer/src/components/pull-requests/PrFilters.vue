<script setup lang="ts">
import { computed } from 'vue'
import { prStages } from '../../../../shared/pull-requests'
import { usePrMessages } from '../../composables/use-pr-messages'
import { usePullRequestsStore } from '../../stores/pull-requests'
import { active, matchesFilter, filters } from '../../pull-requests/list'
import AppIcon from '../ui/AppIcon.vue'
const store = usePullRequestsStore()
defineProps<{ names: ReadonlyMap<string, string> }>()
const t = usePrMessages()
const m = computed(() => t.value.pullRequests)
const counts = computed(() => {
  const groups = new Map<string, { open: number; blocked: number }>()
  for (const item of store.items.filter(active)) {
    if (!item.contextId) continue
    const tally = groups.get(item.contextId) ?? { open: 0, blocked: 0 }
    tally.open++
    if (matchesFilter(item, 'blocked', null)) tally.blocked++
    groups.set(item.contextId, tally)
  }
  return groups
})
function scope(id: string, title: string) {
  const count = counts.value.get(id)
  return count
    ? title + ' · ' + count.open + ' ' + m.value.open + ' · ' + count.blocked + ' ' + m.value.filters.blocked
    : title
}
const assignees = computed(() => [...new Set(store.items.flatMap((p) => p.assignees))].sort())
</script>
<template>
  <div class="pr-row filters">
    <input type="search" v-model="store.query" :placeholder="m.search" :aria-label="m.search" />
    <select :aria-label="m.filter" v-model="store.filter">
      <option v-for="name in filters" :key="name" :value="name">{{ m.filters[name] }}</option>
    </select>
    <select :aria-label="m.context" v-model="store.context">
      <option value="">{{ m.allContexts }}</option>
      <option v-if="store.context && !names.has(store.context)" :value="store.context">{{ store.context }}</option>
      <option v-for="[id, title] in names" :key="id" :value="id">{{ scope(id, title) }}</option>
    </select>
    <select v-model="store.stage" :aria-label="m.stage">
      <option value="">{{ m.stage }} · {{ m.filters.all }}</option>
      <option v-for="s in prStages" :key="s" :value="s">{{ m.stages[s] }}</option>
    </select>
    <select v-model="store.assignee" :aria-label="m.assignee">
      <option value="">{{ m.assignee }} · {{ m.filters.all }}</option>
      <option v-for="name in assignees" :key="name" :value="name">{{ name }}</option>
    </select>
    <select :aria-label="m.sort" v-model="store.sort">
      <option v-for="key in ['rank', 'name', 'stage', 'assignee', 'context'] as const" :key="key" :value="key">
        {{ m[key] }}
      </option>
    </select>
    <button class="button" :aria-pressed="store.grouped" @click="store.grouped = !store.grouped">
      <AppIcon :name="store.grouped ? 'list' : 'board'" />{{ store.grouped ? m.list : m.board }}
    </button>
    <label><input type="checkbox" v-model="store.includeClosed" /> {{ m.includeClosed }}</label>
  </div>
</template>
<style scoped>
.filters {
  margin: 16px 0;
}
.filters input[type='search'] {
  flex: 1;
  min-width: 145px;
}
.filters select {
  max-width: min(100%, 240px);
}
</style>
