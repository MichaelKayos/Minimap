<script setup lang="ts">
/**
 * Unter den Zählern der Seite Sessions (app-rahmen/74, Entscheidung 10; Clickdummy
 * `pageSessions`): „Filter aktiv: …“ mit denselben Werten wie der Chip der Seitenleiste
 * und einem Kreuz, das alle Filter löscht, solange einer gesetzt ist; dahinter „Gruppieren“.
 * Gesetzt werden die Filter im Menü „Filtern“ der Seitenleiste und mit den Zählern.
 */
import { computed, nextTick } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { activeFilterWords } from '../../sessions/session-filter-menu'
import { useAccountsStore } from '../../stores/accounts'
import { useSessionFilters } from '../../stores/session-filters'
import AppIcon from '../ui/AppIcon.vue'
import GroupingSelect from './GroupingSelect.vue'

/** In der Ansicht eines Worktrees ohne „Gruppieren“: Dort steht „braucht dich“ immer zuerst (worktree-management/29). */
defineProps<{ withoutGrouping?: boolean }>()
/** Die Filter sind gelöscht; die Seite setzt den Fokus auf ihre Überschrift. */
const emit = defineEmits<{ cleared: [] }>()
const filters = useSessionFilters()
const accounts = useAccountsStore()
const t = useMessages()
const words = computed(() => t.value.sessionFilters)
const text = computed(() => words.value.activeLine(activeFilterWords(filters.selection, t.value, accounts.names)))

async function clearAll(): Promise<void> {
  filters.clear()
  await nextTick()
  emit('cleared')
}
</script>

<template>
  <div class="overview-filters">
    <div v-if="filters.active" class="page-filter">
      <span class="page-filter-text" :title="text">{{ text }}</span>
      <button
        type="button"
        class="icon-button"
        data-action="clear-filters"
        :aria-label="words.clear"
        :title="words.clear"
        @click="clearAll"
      >
        <AppIcon name="close" />
      </button>
    </div>
    <GroupingSelect v-if="!withoutGrouping" class="grouping" />
  </div>
</template>

<style scoped>
.overview-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 16px;
  margin: -6px var(--overview-padding, 10px) 12px;
  color: var(--muted);
  font-size: var(--text-s);
}

.page-filter {
  display: flex;
  align-items: center;
  gap: 2px;
  min-width: 0;
}

.page-filter-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.page-filter .icon-button {
  width: 22px;
  height: 22px;
}

.page-filter .icon-button :deep(.ui-icon) {
  width: 14px;
  height: 14px;
}

/* „Gruppieren“ am Ende der Zeile, Wort und Feld nebeneinander. */
.grouping {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-inline-start: auto;
}

.grouping :deep(select) {
  min-height: 26px;
}
</style>
