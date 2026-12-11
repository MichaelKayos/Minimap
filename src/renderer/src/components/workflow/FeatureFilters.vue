<script setup lang="ts">
/**
 * Suche und Filter der Feature-Übersicht. Enter in der Suche meldet `submit`
 * (die Übersicht öffnet den ersten Treffer); `focus` und `select` setzen den
 * Fokus von außen in die Suche (Strg/Cmd+F).
 */
import { computed, useTemplateRef } from 'vue'
import { commandKeys } from '../../../../shared/commands'
import { ariaKeys, keyLabel } from '../../../../shared/command-keys'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'

const props = defineProps<{ sunsetCount: number; placeholder?: string | undefined }>()
const emit = defineEmits<{ submit: [] }>()

const navigation = useWorkflowNavigationStore()
const t = useMessages()
const input = useTemplateRef('input')

const label = computed(() => props.placeholder ?? t.value.workflow.features.search)
const searchKey = keyLabel(commandKeys(api.host.id, 'features-search'))
const searchKeyShortcuts = ariaKeys(commandKeys(api.host.id, 'features-search'))

defineExpose({
  focus: (): void => input.value?.focus(),
  select: (): void => input.value?.select()
})
</script>

<template>
  <div class="filters">
    <span class="search-field">
      <input
        ref="input"
        v-model="navigation.featureQuery"
        type="search"
        class="search"
        :placeholder="label"
        :aria-label="label"
        :aria-keyshortcuts="searchKeyShortcuts"
        aria-controls="feature-list"
        @keydown.enter.prevent="emit('submit')"
      />
      <kbd
        v-if="!navigation.featureQuery"
        class="key-hint"
        aria-hidden="true"
        :title="t.workflow.features.searchShortcut(searchKey)"
        >{{ searchKey }}</kbd
      >
    </span>
    <label v-if="sunsetCount" class="toggle"
      ><input v-model="navigation.showSunset" type="checkbox" />
      {{ t.workflow.features.showSunset(sunsetCount) }}</label
    >
  </div>
</template>

<style scoped>
/* Suche und Filter: eine ruhige Zeile über der Liste. */
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-bottom: 12px;
}

.search-field {
  position: relative;
  display: flex;
  flex: 0 1 360px;
  min-width: 0;
}

.search {
  min-width: 0;
  width: 100%;
  padding-inline-end: 64px;
}

.search:hover:not(:focus) {
  border-color: var(--line-hover);
}

.search:focus-visible {
  border-color: var(--line-accent);
}

/* Aussehen der Taste: `.key-hint` in styles/components.css. */
.search-field kbd {
  position: absolute;
  top: 50%;
  right: 8px;
  white-space: nowrap;
  transform: translateY(-50%);
  pointer-events: none;
}

.search:focus + kbd {
  display: none;
}

.toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 34px;
  margin-inline-start: -8px;
  padding: 0 8px;
  color: var(--muted);
  font-size: var(--text-m);
  border-radius: var(--radius-m);
  cursor: pointer;
}

.toggle:hover {
  color: var(--text);
  background: var(--hover);
}
</style>
