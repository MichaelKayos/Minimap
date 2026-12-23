<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import InventoryDetails from './InventoryDetails.vue'
import { useProductMessages } from '../../../composables/use-product-messages'
import type { StudioInventory } from '../../../../../shared/studio/inventory'
import type { inventoryEntries } from '../../../studio/model-inventory'
const props = defineProps<{ rows: ReturnType<typeof inventoryEntries>; snapshot: StudioInventory }>()
const messages = useProductMessages()
const t = computed(() => messages.value.activity)
const selected = ref<string>()
const item = computed(() => props.rows.find((row) => row.key === selected.value))
watch(
  () => props.rows,
  () => {
    selected.value = undefined
  }
)
</script>
<template>
  <p v-if="!rows.length" role="status">{{ t.empty }}</p>
  <div v-else class="split">
    <div class="list">
      <button
        v-for="row in rows"
        :key="row.key"
        type="button"
        :aria-current="row.key === selected"
        @click="selected = row.key"
      >
        <span><strong>{{ row.name }}</strong><small>{{ row.kind }}</small></span>
        <span>{{ row.state }}</span>
      </button>
    </div>
    <InventoryDetails v-if="item" :item="item" :snapshot="snapshot" />
  </div>
</template>
<style scoped>
.list button {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
p,
small {
  color: var(--muted);
}
small {
  display: block;
  margin-top: 3px;
}
.split {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: clamp(16px, 4cqi, 54px);
  overflow-wrap: anywhere;
}
.list {
  max-height: 52vh;
  overflow: auto;
}
.list button {
  width: 100%;
  padding: 12px;
  border: 0;
  border-bottom: 1px solid var(--line);
  background: transparent;
  color: inherit;
  text-align: start;
  font: inherit;
  cursor: pointer;
}
.list button[aria-current='true'],
.list button:hover {
  background: var(--inset);
}
.list button[aria-current='true'] {
  box-shadow: inset 3px 0 var(--accent);
}
@container (width < 620px) {
  .split {
    grid-template-columns: 1fr;
  }
  .list {
    max-height: 26vh;
  }
}
</style>
