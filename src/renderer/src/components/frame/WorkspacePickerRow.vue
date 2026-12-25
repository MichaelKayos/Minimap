<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { previewCounts, type WorkspacePickerEntry } from '../../frame/workspace-switcher'
import AppIcon from '../ui/AppIcon.vue'
import WorkspaceMiniature from './WorkspaceMiniature.vue'

const props = defineProps<{
  entry: WorkspacePickerEntry
  current: boolean
  tabStop: boolean
  menuOpen: boolean
  disabled: boolean
}>()
const emit = defineEmits<{ choose: []; focus: []; menu: [opener: HTMLElement] }>()
const t = useMessages()
const summary = computed(() => {
  const { used, total } = previewCounts(props.entry.layout)
  const words = t.value.workspace
  if (props.entry.preset) return words.count(total)
  const occupied = words.occupied(used, total)
  return props.entry.open ? `${occupied} · ${words.open}` : occupied
})
const actions = computed(() => t.value.workspace.actions(props.entry.name))
</script>

<template>
  <div class="workspace-row" :class="{ 'workspace-current': current }">
    <button
      type="button"
      class="workspace-row-choice"
      :tabindex="tabStop ? 0 : -1"
      :aria-current="current ? 'true' : undefined"
      :aria-keyshortcuts="entry.manage ? 'Shift+F10' : undefined"
      :disabled="disabled"
      @focus="emit('focus')"
      @click="emit('choose')"
    >
      <WorkspaceMiniature v-if="entry.layout" :layout="entry.layout" :contents="!entry.preset" size="row" />
      <AppIcon v-else name="panel" class="workspace-blank-miniature" />
      <span class="workspace-row-label">
        <strong class="truncate" :title="entry.name">{{ entry.name }}</strong>
        <small v-if="entry.layout">{{ summary }}</small>
      </span>
      <AppIcon v-if="current" name="check" class="workspace-row-current" />
    </button>
    <button
      v-if="entry.manage"
      type="button"
      class="workspace-row-more"
      tabindex="-1"
      aria-haspopup="menu"
      :aria-label="actions"
      :aria-expanded="menuOpen"
      :disabled="disabled"
      :title="actions"
      @click="emit('menu', $event.currentTarget as HTMLElement)"
    >
      <AppIcon name="more" />
    </button>
  </div>
</template>

<style scoped>
.workspace-row {
  display: flex;
  align-items: center;
  gap: 3px;
  border-radius: var(--radius-m);
}

.workspace-current {
  background: var(--accent-bg);
}

.workspace-row-choice,
.workspace-row-more {
  display: flex;
  align-items: center;
  border: 0;
  border-radius: var(--radius-s);
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
}

.workspace-row-choice {
  flex: 1;
  min-width: 0;
  min-height: 44px;
  gap: 10px;
  padding: 6px 7px;
}

.workspace-row-more {
  min-width: 28px;
  min-height: 28px;
  justify-content: center;
  padding: 0;
  color: var(--muted);
}

.workspace-row-choice:is(:hover, :focus-visible),
.workspace-row-more:is(:hover, [aria-expanded='true']) {
  background: var(--hover);
  color: var(--text);
}

.workspace-row-label {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  gap: 1px;
}

.workspace-row-label strong {
  font-weight: 650;
}

.workspace-row-choice:focus-visible strong {
  overflow-wrap: anywhere;
  white-space: normal;
}

.workspace-row-label small {
  color: var(--muted);
  font-size: var(--text-s);
}

.workspace-blank-miniature {
  flex: none;
  width: 40px;
  height: 29px;
}

.workspace-row-current {
  color: var(--accent);
}
</style>
