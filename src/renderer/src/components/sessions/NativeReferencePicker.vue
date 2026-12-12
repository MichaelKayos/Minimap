<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { Tab } from '../../sessions/native-references'
const props = defineProps<{ tab: Tab; matches: string[]; active: number; loading: boolean; listId: string }>()
defineEmits<{ open: [tab: Tab]; choose: [index: number]; dismiss: [] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeReferences)
const list = useTemplateRef('list')
watch(
  [() => props.active, () => props.matches],
  ([index]) => list.value?.children[index]?.scrollIntoView?.({ block: 'nearest' }),
  { flush: 'post' }
)
</script>
<template>
  <section class="picker" @keydown.esc.stop.prevent="$emit('dismiss')">
    <!-- Beim Wechsel der Liste bleibt die Schreibmarke auch in WebKit im Eingabefeld. -->
    <div class="tabs" @mousedown.prevent>
      <button type="button" class="button quiet" :aria-pressed="tab === 'files'" @click="$emit('open', 'files')">
        {{ t.files }}
      </button>
      <button type="button" class="button quiet" :aria-pressed="tab === 'skills'" @click="$emit('open', 'skills')">
        {{ t.skills }}
      </button>
      <button class="button quiet close" type="button" :aria-label="t.close" :title="t.close" @click="$emit('dismiss')">
        ×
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
        :title="item"
        :aria-selected="active === index"
        class="button quiet"
        tabindex="-1"
        @pointerdown.prevent
        @click="$emit('choose', index)"
      >
        <span class="prefix" aria-hidden="true">{{ tab === 'files' ? '@' : '/' }}</span>
        <span class="truncate">{{ item }}</span>
        <span v-if="active === index" class="enter" aria-hidden="true">↵</span>
      </button>
    </div>
  </section>
</template>
<style scoped>
.picker {
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  background: var(--surface);
  margin-bottom: 10px;
  padding: 4px;
}
.tabs {
  display: flex;
  gap: 6px;
  border-bottom: 1px solid var(--line);
  padding-bottom: 4px;
  margin-bottom: 4px;
}
.close,
.enter {
  margin-left: auto;
  color: var(--muted);
}
.prefix {
  flex: none;
  color: var(--muted);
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
  gap: 8px;
}
.picker .button[aria-pressed='true'],
.picker .button[aria-selected='true'] {
  background: var(--selected);
  color: var(--accent);
}
p {
  padding: 6px;
  color: var(--muted);
  margin: 0;
}
</style>
