<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useImportStore } from '../../stores/outside-import'
const store = useImportStore()
const messages = useMessages()
const t = computed(() => messages.value.outsideImport)
import { patterns } from '../../outside-import/plan'
import ImportProfiles from './ImportProfiles.vue'
</script>
<template>
  <div class="sources">
    <div class="actions">
      <button type="button" class="button" data-import="files" @click="store.select('files')">
        {{ t.files }}
      </button>
      <button type="button" class="button" data-import="folders" @click="store.select('folders')">
        {{ t.folders }}
      </button>
    </div>
    <p v-if="!store.source" class="hint">{{ t.drop }}</p>
    <div v-else class="paths"><div v-for="path in store.source.sources" :key="path">{{ path }}</div></div>
  </div>
  <label class="field"
    >{{ t.target }}<input v-model="store.options.target" data-import="target" :placeholder="t.root"
  /></label>
  <label><input v-model="store.options.contents" data-import="contents" type="checkbox" /> {{ t.contents }}</label>
  <ImportProfiles />
  <details>
    <summary>{{ t.filter }}</summary>
    <label v-for="key in ['include', 'exclude'] as const" :key="key" class="field"
      >{{ t[key]
      }}<input
        :value="store.options[key].join(', ')"
        @change="store.options[key] = patterns(($event.target as HTMLInputElement).value)"
    /></label>
  </details>
</template>
<style scoped>
.field {
  display: grid;
  gap: 6px;
  min-width: 0;
}
.field input {
  min-width: 0;
}
details .field {
  margin-top: 8px;
}
.sources {
  padding: 18px;
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-m);
  background: var(--inset);
}
.paths {
  overflow: auto;
  max-height: 90px;
  overflow-wrap: anywhere;
  margin-top: 12px;
}
.hint {
  margin: 10px 0 0;
  color: var(--muted);
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
