<script setup lang="ts">
/**
 * Das Feld „Session suchen“ über dem Session-Baum (sessions/42), mit dem Kürzel
 * daneben, solange es leer ist. Was die Tasten darin tun, entscheidet
 * SessionTree.vue; es bekommt jedes `keydown` des Felds.
 */
import { useTemplateRef } from 'vue'
import { ariaKeys, commandKeys, keyLabel } from '../../../../shared/commands'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'

const query = defineModel<string>({ required: true })
const emit = defineEmits<{ keydown: [event: KeyboardEvent] }>()

const t = useMessages()
const searchKey = keyLabel(commandKeys(api.host.id, 'sessions-search'))
const keyShortcut = ariaKeys(commandKeys(api.host.id, 'sessions-search'))
const input = useTemplateRef('input')

defineExpose({
  focus: (): void => input.value?.focus(),
  select: (): void => input.value?.select()
})
</script>

<template>
  <div class="tools">
    <label class="search-field">
      <svg class="icon" viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="8.5" cy="8.5" r="4.7" />
        <path d="m12 12 4 4" />
      </svg>
      <input
        ref="input"
        v-model="query"
        type="search"
        :placeholder="t.sidebar.search"
        :aria-label="t.sidebar.search"
        aria-controls="session-tree"
        :aria-keyshortcuts="keyShortcut"
        autocomplete="off"
        spellcheck="false"
        @keydown="emit('keydown', $event)"
      />
      <kbd v-if="!query" aria-hidden="true">{{ searchKey }}</kbd>
    </label>
    <!-- Rechts neben dem Feld: „Alle zuklappen“ der Seitenleiste (SidePanel.vue). -->
    <slot />
  </div>
</template>

<style scoped>
.tools {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 4px;
  padding: 0 12px 12px;
}

.search-field {
  display: flex;
  flex: 1;
  min-width: 0;
  align-items: center;
  gap: 8px;
  min-height: 35px;
  padding: 0 8px;
  color: var(--muted);
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: text;
}

.search-field:hover {
  border-color: var(--line-hover);
}

.search-field:focus-within {
  border-color: var(--line-accent);
}

.search-field input {
  flex: 1;
  min-width: 0;
  /* Ohne den Rahmen der Felder (styles/fields.css): Die Zeile ist das Feld. */
  min-height: 0;
  padding: 0;
  border-radius: 0;
  color: var(--text);
  background: transparent;
  border: 0;
  outline: none;
  font: inherit;
}

.search-field input::placeholder {
  color: var(--muted);
}

.search-field kbd {
  flex: none;
  padding: 1px 5px;
  color: var(--muted);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-s);
  font: var(--text-s)/1.5 var(--sans);
}

.icon {
  flex: none;
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.45;
  stroke-linecap: round;
  stroke-linejoin: round;
}

@media (forced-colors: active) {
  .search-field:focus-within {
    outline: 2px solid Highlight;
    outline-offset: -1px;
  }
}
</style>
