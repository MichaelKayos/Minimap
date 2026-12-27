<script setup lang="ts">
import { computed, ref } from 'vue'
import type { ExtensionTool } from '../../../../shared/sessions/native-extensions'
import { useMessages } from '../../composables/use-i18n'
import type { SessionId } from '../../../../shared/brands'
import NativeExtensionArguments from './NativeExtensionArguments.vue'
const props = defineProps<{ sessionId: SessionId; tools: ExtensionTool[]; partial: boolean; disabled: boolean }>()
const emit = defineEmits<{ review: [tool: string, json: string]; propose: [prompt: string] }>()
const messages = useMessages()
const selected = ref('')
const tool = computed(() => props.tools.find((item) => item.name === selected.value))
</script>
<template>
  <p v-if="partial">{{ messages.nativeExtensions.partial }}</p>
  <p v-if="!tools.length">{{ messages.nativeExtensions.empty }}</p>
  <div v-else class="catalog">
    <label
      >{{ messages.nativeExtensions.tool }}
      <select v-model="selected" required :disabled="disabled">
        <option disabled value="">—</option>
        <option v-for="item in tools" :key="item.name">{{ item.name }}</option>
      </select>
    </label>
    <NativeExtensionArguments
      v-if="tool"
      :key="tool.name"
      :tool="tool"
      :session-id="sessionId"
      :disabled="disabled"
      @review="(name, json) => emit('review', name, json)"
      @propose="emit('propose', $event)"
    />
  </div>
</template>
<style scoped>
.catalog,
.catalog :deep(form),
.catalog :deep(label) {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
}
select,
.catalog :deep(textarea) {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  font: inherit;
  background: var(--inset);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  padding: 7px 8px;
}
</style>
