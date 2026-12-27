<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useImportStore } from '../../stores/outside-import'
const store = useImportStore()
const messages = useMessages()
const t = computed(() => messages.value.outsideImport)
import { localOverwrite, bytesLabel } from '../../outside-import/plan'
const props = defineProps<{ index: number }>()
const row = computed(() => store.rows[props.index]!)
</script>
<template>
  <div class="path">
    <div class="truncate" :title="row.item.source">{{ row.item.target }}</div>
    <small class="truncate"
      ><strong v-if="row.item.conflict !== 'none'">{{ t.conflicts[row.item.conflict] }} · </strong></small
    >
    <small class="truncate"
      ><strong v-if="row.item.sensitive">{{ t.sensitive }} · </strong
      >{{ row.item.reason ? t.reason[row.item.reason] : row.item.directory ? t.directory : bytesLabel(row.item.size) }}
      · {{ t.git[row.item.git] }}</small
    >
  </div>
  <div v-if="row.item.conflict !== 'none' && row.item.status === 'pending' && row.selected" class="resolution">
    <select
      :disabled="store.scanning"
      v-model="row.choice"
      :aria-label="t.conflicts[row.item.conflict]"
      @change="row.approved = false"
    >
      <option v-for="(label, key) in t.choices" :key="key" :value="key">
        {{ label }}
      </option>
    </select>
    <label v-if="localOverwrite(row)"
      ><input :disabled="store.scanning" v-model="row.approved" type="checkbox" data-confirm />{{ t.confirm }}</label
    >
  </div>
</template>
<style scoped>
.resolution {
  display: grid;
  font-size: var(--text-s);
  gap: 2px;
}
.resolution select {
  min-height: 26px;
  padding: 2px;
}
.path {
  flex: 1;
  min-width: 0;
}
small {
  display: block;
  color: var(--muted);
  font-size: var(--text-s);
}
strong {
  color: var(--amber);
}
</style>
