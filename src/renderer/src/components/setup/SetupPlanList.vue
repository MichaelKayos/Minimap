<script setup lang="ts">
import type { SetupPlanItem } from '../../../../shared/setup/model'
import { useMessages } from '../../i18n'

/**
 * Eine Liste aus dem Plan von „Projekt einrichten“: Pfad und was damit
 * geschieht; ohne Einträge nichts.
 */
defineProps<{ items: SetupPlanItem[] }>()
const t = useMessages()

const shownPath = (item: SetupPlanItem): string => (item.kind === 'folder' ? `${item.path}/` : item.path)
</script>

<template>
  <ul v-if="items.length" class="plan">
    <li v-for="item in items" :key="`${item.kind}:${item.path}`" :class="`action-${item.action}`">
      <code>{{ shownPath(item) }}</code>
      <span class="action">{{ t.setup.dialog.action(item.action) }}</span>
    </li>
  </ul>
</template>

<style scoped>
.plan {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.plan li {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 12px;
}

.plan .action {
  color: var(--muted);
  font-size: var(--text-m);
}

.plan .action-create .action,
.plan .action-section .action {
  color: var(--text);
}
</style>
