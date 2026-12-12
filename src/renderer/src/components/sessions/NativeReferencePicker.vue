<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { Tab } from '../../sessions/native-references'
const props = defineProps<{ tab: Tab; matches: string[]; active: number; loading: boolean; listId: string }>()
defineEmits<{ open: [tab: Tab]; choose: [index: number] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeReferences)
const list = useTemplateRef('list')
watch(
  () => props.active,
  (index) => list.value?.children[index]?.scrollIntoView?.({ block: 'nearest' }),
  { flush: 'post' }
)
</script>
<template>
  <section class="picker">
    <div class="tabs">
      <button type="button" class="button quiet" :aria-pressed="tab === 'files'" @click="$emit('open', 'files')">
        {{ t.files }}
      </button>
      <button type="button" class="button quiet" :aria-pressed="tab === 'skills'" @click="$emit('open', 'skills')">
        {{ t.skills }}
      </button>
    </div>
    <p v-if="!matches.length" role="status">{{ loading ? t.loading : t.empty }}</p>
    <div :id="listId" ref="list" role="listbox" :aria-label="t[tab]">
      <button
        v-for="(item, index) in matches"
        :id="listId + '-' + index"
        :key="item"
        type="button"
        role="option"
        :aria-selected="active === index"
        class="button quiet"
        tabindex="-1"
        @pointerdown.prevent
        @click="$emit('choose', index)"
      >
        <span class="truncate">{{ item }}</span>
      </button>
    </div>
  </section>
</template>
<style scoped>
.picker {
  border-bottom: 1px solid var(--line);
  margin-bottom: 6px;
  padding-bottom: 4px;
}
.tabs {
  display: flex;
  gap: 6px;
}
[role='listbox'] {
  max-height: min(20vh, 170px);
  overflow: auto;
}
.button {
  min-height: 28px;
  padding: 3px 7px;
  font-size: var(--text-m);
}
[role='option'] {
  display: flex;
  justify-content: flex-start;
  width: 100%;
}
[aria-pressed='true'],
[aria-selected='true'] {
  background: var(--selected);
}
p {
  padding: 6px;
  color: var(--muted);
  margin: 0;
}
</style>
