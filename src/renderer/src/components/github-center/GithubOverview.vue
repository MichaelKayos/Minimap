<script setup lang="ts">
import { computed } from 'vue'
import { githubOf } from '../../../../shared/pr-platform'
import { usePullRequestsStore } from '../../stores/pull-requests'
import { useGithubMessages } from '../../composables/use-github-messages'
import { active, forGithub } from '../../pull-requests/list'
import { matchesQueue, type QueueFilter } from '../../pull-requests/attention'
import GithubStacks from './GithubStacks.vue'
import AppIcon from '../ui/AppIcon.vue'
defineEmits<{ filter: [key: QueueFilter] }>()
const store = usePullRequestsStore()
const items = computed(() => store.items.filter(forGithub))
const messages = useGithubMessages()
const c = computed(() => messages.value.githubCenter)
const keys = ['inbox', 'requested', 'failed', 'unresolved', 'changesRequested', 'blocked', 'notes', 'local'] as const
const rows = computed(() =>
  keys.map((key) => ({
    key,
    label: key === 'blocked' || key === 'local' ? messages.value.pullRequests.filters[key] : c.value[key],
    count: items.value.filter((item) => active(item) && matchesQueue(item, key, store.snapshot?.login ?? null)).length
  }))
)
const repositories = computed(() => [...new Set(items.value.flatMap((item) => githubOf(item)?.repository ?? []))])
</script>
<template>
  <div class="overview">
    <h2>{{ repositories.join(' · ') || c.summary }}</h2>
    <p>{{ items.length ? c.guide : c.empty }}</p>
    <div v-if="items.length" class="groups">
      <button v-for="row in rows" :key="row.key" :disabled="!row.count" @click="$emit('filter', row.key)">
        <span>{{ row.label }}</span><strong>{{ row.count }}</strong
        ><AppIcon :class="{ empty: !row.count }" name="right" />
      </button>
    </div>
    <p class="pr-muted">{{ c.inboxHint }}</p>
    <GithubStacks />
  </div>
</template>
<style scoped>
.overview {
  max-width: 60ch;
  margin-inline: auto;
  line-height: 1.55;
}
.groups {
  border-top: 1px solid var(--line);
  margin: 22px 0;
}
.empty {
  visibility: hidden;
}
.groups button {
  display: flex;
  width: 100%;
  gap: 12px;
  align-items: center;
  text-align: left;
  background: none;
  border: 0;
  border-bottom: 1px solid var(--line);
  padding: 12px 6px;
  color: var(--text);
  font: inherit;
  cursor: pointer;
}
.groups strong {
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}
.groups button:hover:enabled {
  background: var(--hover);
}
.groups button:disabled {
  color: var(--muted);
  cursor: default;
}
</style>
