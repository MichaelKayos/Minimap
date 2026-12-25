<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue'
import { Search } from '@lucide/vue'
import { useMessages } from '../../composables/use-i18n'
import NativePopover from './NativePopover.vue'
import type { Tab } from '../../sessions/native-references'
const props = defineProps<{
  tab: Tab
  matches: string[]
  /** Skills, deren Kopf sich nicht lesen lässt. */
  unavailable?: string[]
  active: number
  loading: boolean
  listId: string
  skills: boolean
}>()
const filter = defineModel<string>('filter', { required: true })
const search = useTemplateRef('search')
defineExpose({ focus: () => search.value?.focus({ preventScroll: true }) })
defineEmits<{ navigate: [event: KeyboardEvent]; open: [tab: Tab]; choose: [index: number]; dismiss: []; browse: [] }>()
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
  <NativePopover :width="460" class="picker" @keydown.esc.stop.prevent="$emit('dismiss')">
    <div class="tabs" @mousedown.prevent>
      <button type="button" class="button quiet" :aria-pressed="tab === 'files'" @click="$emit('open', 'files')">
        {{ t.files }}
      </button>
      <button
        v-if="skills"
        type="button"
        class="button quiet"
        :aria-pressed="tab === 'skills'"
        @click="$emit('open', 'skills')"
      >
        {{ t.skills }}
      </button>
      <slot />
      <button class="button quiet close" type="button" :aria-label="t.close" :title="t.close" @click="$emit('dismiss')">
        ×
      </button>
    </div>
    <label class="filter">
      <Search :size="14" aria-hidden="true" />
      <input
        type="search"
        ref="search"
        v-model="filter"
        :aria-label="t.search[tab]"
        :placeholder="t.search[tab]"
        autocomplete="off"
        :aria-controls="listId"
        :aria-activedescendant="matches.length ? listId + '-' + active : undefined"
        @keydown="$event.key !== 'Escape' && $emit('navigate', $event)"
      />
    </label>
    <div v-if="tab === 'files'" class="external">
      <button type="button" class="button quiet" @mousedown.prevent @click="$emit('browse')">
        {{ t.external }}
      </button>
    </div>
    <p v-if="!matches.length && !unavailable?.length" role="status">{{ loading ? t.loading : t.empty }}</p>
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
      <div v-for="item in unavailable" :key="item" role="option" aria-disabled="true" aria-selected="false">
        <span class="prefix" aria-hidden="true">/</span>
        <span class="truncate">{{ item }}</span>
        <span class="enter">{{ t.unreadable }}</span>
      </div>
    </div>
  </NativePopover>
</template>
<style scoped>
.picker {
  height: 216px;
}
.filter {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 0 8px;
  margin: 2px 0 5px;
  border-radius: var(--radius-m);
  color: var(--muted);
  background: var(--composer-control);
  flex: none;
}
.filter input {
  flex: 1;
  min-width: 0;
  background: transparent;
  border: none;
  padding: 6px 0;
  color: var(--text);
  font: inherit;
  outline: none;
}
.filter:focus-within {
  box-shadow: inset 0 0 0 1px var(--composer-edge);
}
.picker:popover-open {
  display: flex;
  flex-direction: column;
}
.tabs,
.external {
  flex: none;
}
.tabs {
  display: flex;
  gap: 6px;
  border-bottom: 1px solid var(--composer-edge);
  padding-bottom: 4px;
  margin-bottom: 4px;
}
.external {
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
  min-height: 48px;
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
[aria-disabled] {
  padding: 6px 7px;
  color: var(--muted);
}
.picker .button[aria-pressed='true'],
.picker .button[aria-selected='true'] {
  background: var(--composer-control);
  color: var(--text);
}
p {
  padding: 6px;
  color: var(--muted);
  margin: 0;
}
</style>
