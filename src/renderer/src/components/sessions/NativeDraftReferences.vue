<script setup lang="ts">
import { FileText, X } from '@lucide/vue'
import { computed } from 'vue'
import type { SessionId } from '../../../../shared/brands'
import { useMessages } from '../../composables/use-i18n'
import { useNativeChatStore } from '../../stores/native-chat'
import { referenceKey, referenceName } from '../../sessions/native-references'
import NativeAttachment from './NativeAttachment.vue'

const props = defineProps<{ sessionId: SessionId }>()
const emit = defineEmits<{ remove: [index: number] }>()
const messages = useMessages()
const chat = useNativeChatStore()
const items = computed(() => {
  const draft = chat.draftFor(props.sessionId)
  const files = new Map(draft.attachments.map((file) => [file.name, file]))
  return draft.references
    .map((entry, index) => ({
      index,
      entry,
      key: referenceKey(entry),
      label: referenceName(entry, messages.value),
      file: entry.kind === 'attachment' ? files.get(entry.name) : undefined
    }))
    .filter((item) => item.entry.kind !== 'skill')
})
</script>
<template>
  <div v-if="items.length" class="references" role="group" :aria-label="messages.nativeReferences.selected">
    <div v-for="{ key, label, file, index } in items" :key="key" class="attached">
      <NativeAttachment v-if="file" :file="file" />
      <span v-else class="name" :title="label">
        <FileText :size="13" aria-hidden="true" />
        <span class="truncate">{{ label }}</span>
      </span>
      <button
        type="button"
        class="button quiet remove-reference"
        :aria-label="messages.nativeReferences.remove + ' · ' + label"
        :title="messages.nativeReferences.remove"
        @click="emit('remove', index)"
      >
        <X :size="12" aria-hidden="true" />
      </button>
    </div>
  </div>
</template>
<style scoped>
.references,
.attached {
  display: flex;
  align-items: center;
  min-width: 0;
  gap: 4px;
}
.references {
  flex-wrap: wrap;
  max-height: 18vh;
  overflow: auto;
  padding-inline: 2px;
  margin-bottom: var(--input-gap);
  gap: 6px;
}
.attached {
  max-width: 100%;
  gap: 0;
  padding-right: 1px;
  box-sizing: border-box;
  background: var(--composer-control);
  border: 1px solid var(--composer-edge);
  border-radius: var(--radius-m);
}
.name {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  padding: 0 1px 0 7px;
  font-size: var(--text-s);
}
.name svg {
  flex: none;
  color: var(--composer-label);
}
.remove-reference {
  flex: none;
  min-height: 24px;
  width: 24px;
  padding: 2px 0 0;
  color: var(--muted);
}
.attached :deep(> .button.quiet:hover) {
  background: transparent;
  border-color: transparent;
}
</style>
