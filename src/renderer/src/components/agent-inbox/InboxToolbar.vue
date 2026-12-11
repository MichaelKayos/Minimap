<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'

defineProps<{ profileCount: number; hasChats: boolean }>()
const t = useMessages()
</script>

<template>
  <div class="top raster-top">
    <h1 class="page-title" tabindex="-1">{{ t.inbox.title }}</h1>
    <div class="actions">
      <slot name="agents">
        <button class="button" type="button" disabled>
          {{ t.inbox.agents }} <span class="count">({{ profileCount }})</span>
        </button>
      </slot>
      <slot name="settings">
        <button class="button" type="button" disabled>{{ t.inbox.settings }}</button>
      </slot>
      <slot v-if="hasChats" name="new-chat">
        <button class="button" type="button" disabled><AppIcon name="plus" />{{ t.inbox.newChat }}</button>
      </slot>
    </div>
  </div>
</template>

<style scoped>
.top {
  --overview-padding: var(--page-inline);
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px 16px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--line);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.count {
  color: var(--muted);
}

@container inbox (max-width: 560px) {
  .top {
    --overview-padding: 14px;
  }
}
</style>
