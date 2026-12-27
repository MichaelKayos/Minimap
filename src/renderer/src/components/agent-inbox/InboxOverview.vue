<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'
import { useInboxViewStore } from '../../stores/inbox-view'
import type { ListRow } from '../../agent-inbox/lists'
import type { InboxFilter } from '../../../../shared/agent-inbox/view-memory'
import ReviewThreads from './ReviewThreads.vue'
import AppIcon from '../ui/AppIcon.vue'
defineProps<{ lists: Record<InboxFilter, ListRow[]> }>()
defineEmits<{ choose: [key: InboxFilter] }>()
const t = useMessages()
const memory = useInboxViewStore()
const groups = ['needs', 'unread', 'running', 'failed'] as const
</script>
<template>
  <ReviewThreads />
  <aside v-if="memory.preferences.overview" :aria-label="t.inbox.view.overview" class="overview">
    <strong>{{ t.inbox.view.overview }}</strong>
    <button
      class="button quiet"
      v-for="key in groups"
      :key="key"
      :disabled="!lists[key].length"
      @click="$emit('choose', key)"
    >
      {{ t.inbox.filters[key] }} {{ lists[key].length }}
    </button>
    <button class="icon-button" :aria-label="t.inbox.delivery.close" @click="memory.configure({ overview: false })">
      <AppIcon name="close" />
    </button>
  </aside>
</template>
<style scoped>
.overview {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  font-size: var(--text-m);
  padding: 6px var(--page-inline);
  border-bottom: 1px solid var(--line);
}
.overview button {
  min-height: 28px;
  padding-block: 2px;
}
.icon-button {
  margin-inline-start: auto;
}
</style>
