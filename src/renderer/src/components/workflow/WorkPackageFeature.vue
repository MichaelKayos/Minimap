<script setup lang="ts">
import { type packageGroups, selectionState } from '../../workflow/work-package'
type Group = ReturnType<typeof packageGroups>[number]
defineProps<{ feature: Group['features'][number]; selected: Set<string> }>()
const emit = defineEmits<{ toggle: [items: readonly { path: string }[]] }>()
</script>
<template>
  <div class="feature">
    <input
      type="checkbox"
      :aria-label="feature.title"
      v-bind="selectionState(feature.tickets, selected)"
      @change="emit('toggle', feature.tickets)"
    />
    <details>
      <summary>{{ feature.title }} ({{ feature.tickets.length }})</summary>
      <label v-for="ticket in feature.tickets" :key="ticket.path">
        <input type="checkbox" :checked="selected.has(ticket.path)" @change="emit('toggle', [ticket])" />
        <code>{{ ticket.number }}</code> {{ ticket.title }}
      </label>
    </details>
  </div>
</template>
<style scoped>
label,
.feature {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
code {
  color: var(--muted);
}
.feature {
  align-items: baseline;
  margin: 8px 0 0 24px;
}
details {
  flex: 1;
}
summary {
  cursor: pointer;
}
details label {
  margin: 8px 0 0 16px;
}
</style>
