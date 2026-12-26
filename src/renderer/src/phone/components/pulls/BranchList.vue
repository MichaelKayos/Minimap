<script setup lang="ts">
/** Eingeklappt: Branches, zu denen es keinen Pull Request gibt, mit Abstand zu main und Alter des letzten Commits. */
import { ChevronRight } from '@lucide/vue'
import type { RemoteBranch } from '../../../../../shared/remote/pulls'
import { useRemoteText } from '../../composables/use-remote-text'
import AgeWord from '../ui/AgeWord.vue'

/** `named`: Das Projekt steht dabei, weil die Liste mehrere mischt. */
defineProps<{ branches: RemoteBranch[]; named: boolean }>()
const t = useRemoteText()
</script>

<template>
  <details class="branches">
    <summary>
      <ChevronRight class="turn" :size="16" aria-hidden="true" />
      <span>{{ t.pulls.branches }} · {{ branches.length }}</span>
    </summary>
    <ul class="rows">
      <li v-for="branch in branches" :key="branch.project + ' ' + branch.name">
        <span class="name">{{ branch.name }}</span>
        <span class="row-meta">
          <span v-if="named">{{ branch.project }}</span>
          <span>{{ t.pulls.distance(branch) }}</span>
          <AgeWord v-if="branch.quietMs !== undefined" class="age" :ms="branch.quietMs" />
        </span>
      </li>
    </ul>
  </details>
</template>

<style scoped>
.branches {
  margin-top: 16px;
}

summary {
  display: flex;
  align-items: center;
  min-height: 44px;
  gap: 4px;
  font-weight: 600;
  list-style: none;
  cursor: pointer;
}

summary::-webkit-details-marker {
  display: none;
}

.branches[open] .turn {
  transform: rotate(90deg);
}

li {
  padding: 10px 0;
}

.name {
  display: block;
  overflow-wrap: anywhere;
}
</style>
