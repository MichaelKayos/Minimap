<script setup lang="ts">
import { referenceKey, type InboxReference } from '../../agent-inbox/threads'
import { useInboxReferences } from '../../composables/use-inbox-references'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'

const entries = defineModel<InboxReference[]>({ required: true })
const t = useMessages()
const references = useInboxReferences()
</script>

<template>
  <span v-for="(entry, index) in entries" :key="entry.kind + ':' + referenceKey(entry)" class="chip">
    {{ references.label(entry) }}
    <button
      type="button"
      :aria-label="t.inbox.chatWrites.remove(references.label(entry))"
      @click="entries = entries.filter((_, n) => n !== index)"
    >
      <AppIcon name="close" />
    </button>
  </span>
</template>

<style scoped>
.chip {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  padding-inline: 8px 4px;
  border: 1px solid var(--line);
  border-radius: var(--radius-round);
}
button {
  display: grid;
  padding: 2px;
  place-items: center;
}
button svg {
  width: 12px;
  height: 12px;
}
</style>
