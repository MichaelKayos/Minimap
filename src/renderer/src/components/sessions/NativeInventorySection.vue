<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { InventoryRecord, Inventory } from '../../../../shared/sessions/native-inventory'
import type { EntryPath } from '../../../../shared/brands'
import type { Draft } from '../../sessions/native-queue'
import { sectionHint, sourceLabel } from '../../sessions/native-inventory'
const props = defineProps<{
  section: InventoryRecord['category']
  inventory: Inventory
  draft: Draft
  canShare: boolean
  canUse?: boolean
}>()
const emit = defineEmits<{ include: [path: EntryPath]; inspect: [item: InventoryRecord] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeInventory)
const hint = computed(() => sectionHint(props.inventory.provider, props.section, t.value))
const files = computed(
  () => new Set(props.draft.references.filter((item) => item.kind === 'file').map((item) => item.entry))
)
function action(item: InventoryRecord) {
  const entry = item.entry
  if (entry && props.canShare) {
    const added = files.value.has(entry)
    return { disabled: added, label: added ? t.value.included : t.value.add, run: () => emit('include', entry) }
  }
  if (item.category === 'mcp' && item.state === 'configured' && item.version)
    return { disabled: !props.canUse, label: messages.value.nativeExtensions.inspect, run: () => emit('inspect', item) }
}
const records = computed(() =>
  props.inventory.records
    .filter((item) => item.category === props.section)
    .map((item) => ({
      ...item,
      sourceLabel: sourceLabel(props.inventory.provider, item, t.value),
      button: action(item)
    }))
)
</script>
<template>
  <details :open="section === 'instructions'" :class="section">
    <summary>{{ t[section] }} <span v-if="section !== 'skills'">{{ records.length }}</span></summary>
    <p>{{ hint }}</p>
    <p v-if="section === 'mcp' && !canUse">{{ messages.nativeExtensions.requires }}</p>
    <slot />
    <small v-if="section === 'skills'">{{ t.local }}</small>
    <ul v-if="records.length">
      <li v-for="(row, i) in records" :key="i">
        <div><bdi>{{ row.name }}</bdi><small>{{ row.sourceLabel }}</small></div>
        <button
          v-if="row.button"
          type="button"
          class="button quiet"
          :disabled="row.button.disabled"
          @click="row.button.run"
        >
          {{ row.button.label }}
        </button>
        <span v-else>{{ t.states[row.state] }}</span>
      </li>
    </ul>
    <p v-else>{{ t.empty }}</p>
  </details>
</template>
