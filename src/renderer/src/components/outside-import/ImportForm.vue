<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useImportStore } from '../../stores/outside-import'
import ImportSources from './ImportSources.vue'
import ImportTree from './ImportTree.vue'
const store = useImportStore()
const messages = useMessages()
const t = computed(() => messages.value.outsideImport)
const canStart = computed(() => !store.pending && store.choices?.some((d) => d.choice !== 'skip'))
</script>
<template>
  <fieldset :disabled="store.busy">
    <ImportSources />
    <div class="actions">
      <button
        type="button"
        class="button"
        :disabled="!store.source || store.scanning"
        data-import="preview"
        @click="store.preview"
      >
        {{ store.scanning ? t.reading : t.preview }}
      </button>
      <button v-if="store.scanId || store.scanning" type="button" class="button" @click="store.clear">
        {{ t.cancel }}
      </button>
    </div>
    <ImportTree v-if="store.scanId" />
    <div v-if="store.scanId && !store.scanning" class="actions">
      <button type="button" class="button primary" :disabled="!canStart" data-import="start" @click="store.start">
        {{ t.start }}
      </button>
      <span v-if="!store.choices">{{ t.resolve }}</span>
    </div>
  </fieldset>
</template>
<style scoped>
fieldset {
  display: grid;
  gap: 14px;
  padding: 0;
  border: 0;
  margin: 0;
  min-width: 0;
}

.actions {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  align-items: baseline;
}
</style>
