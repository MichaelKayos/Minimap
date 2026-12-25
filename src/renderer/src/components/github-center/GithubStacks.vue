<script setup lang="ts">
import { computed } from 'vue'
import { useGithubMessages } from '../../composables/use-github-messages'
import { usePullRequestsStore } from '../../stores/pull-requests'
import { stackOrder } from '../../../../shared/pr-dependencies'
import { active, nameOf, forGithub } from '../../pull-requests/list'
import { useRepositoryState } from '../../composables/use-repository-state'
const { worktrees } = useRepositoryState()
const store = usePullRequestsStore()
const items = computed(() => store.items.filter(forGithub))
const messages = useGithubMessages()
const c = computed(() => messages.value.githubCenter)
const rows = computed(() => stackOrder(items.value.filter(active)))
function checkout(branch: string | null) {
  if (!branch) return ''
  return worktrees.value
    .filter((tree) => tree.branch === branch)
    .map((tree) => tree.path)
    .join(' · ')
}
function parents(ids: string[]) {
  return ids
    .map((id) => items.value.find((item) => item.id === id))
    .flatMap((item) => (item ? [nameOf(item)] : []))
    .join(', ')
}
</script>
<template>
  <details v-if="rows.length" class="stacks">
    <summary>{{ c.stacks }} · {{ rows.length }}</summary>
    <p>{{ c.stackHint }}</p>
    <button v-for="{ item, level, parents: refs } in rows" :key="item.id" @click="store.open(item.id)">
      <b>{{ level ?? c.ambiguous }}</b>
      <span
        >{{ nameOf(item) }}<small>{{ item.base }} ← {{ item.branch }}</small><small>{{ checkout(item.branch) }}</small
        ><small v-if="refs.length">{{ c.after }} · {{ parents(refs) }}</small>
        <small v-if="item.blockers.length">{{ c.blockers }} · {{ item.blockers.join(', ') }}</small></span
      >
    </button>
  </details>
</template>
<style scoped>
summary {
  cursor: pointer;
  font-weight: 600;
}
button {
  display: flex;
  width: 100%;
  padding: 10px 0;
  gap: 12px;
  background: none;
  border: 0;
  border-bottom: 1px solid var(--line);
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
button:hover {
  background: var(--hover);
}
small {
  display: block;
  color: var(--muted);
}
b {
  color: var(--accent);
}
</style>
