<script setup lang="ts">
/** Eine Azure-Zeile der Übersicht. Beim Bau erweitert sie `PrListItem.vue`, samt Rang ändern. */
import { computed } from 'vue'
import type { PullRequest } from '@src/shared/pull-requests'
import { usePrMessages } from '@src/renderer/src/composables/use-pr-messages'
import { usePullRequestsStore } from '@src/renderer/src/stores/pull-requests'
import { azure } from './daten'
import { useTexte } from './texte'

const props = defineProps<{ pr: PullRequest }>()
const emit = defineEmits<{ open: [] }>()
const t = useTexte()
const messages = usePrMessages()
const m = computed(() => messages.value.pullRequests)
const store = usePullRequestsStore()
const az = computed(() => azure.get(props.pr.id))
const title = computed(() => (az.value ? `!${az.value.number} ` : '') + props.pr.title)
const subtitle = computed(() =>
  (az.value ? ['Azure DevOps', az.value.repository, az.value.author] : [t.value.local, props.pr.branch]).join(' · ')
)
const status = computed(() => (az.value ? t.value[az.value.status] : t.value.ambiguous))
</script>

<template>
  <div class="pr-row item">
    <span class="rank">{{ store.ranks.get(pr.id) ?? '–' }}</span>
    <button class="button quiet" :aria-label="`${m.favorite} · ${title}`" :aria-pressed="pr.favorite">
      {{ pr.favorite ? '★' : '☆' }}
    </button>
    <button class="pr-entry" @click="emit('open')">
      {{ title }}<small>{{ subtitle }}</small>
    </button>
    <div class="state">
      <template v-if="pr.stage">{{ m.stages[pr.stage] }}</template><small :class="{ attention: !az }">{{ status }}</small>
    </div>
  </div>
</template>

<style scoped>
.item {
  padding: 4px 0;
  border-top: 1px solid var(--line);
  gap: 3px;
}
.rank {
  width: 55px;
  color: var(--muted);
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.item .pr-entry {
  flex: 1;
  min-width: 100px;
}
.state {
  text-align: end;
}
.state small.attention {
  color: var(--amber);
}
@container (max-width: 480px) {
  .item .pr-entry {
    min-width: calc(100% - 112px);
  }
  .state {
    padding-left: 8px;
    text-align: start;
  }
}
</style>
