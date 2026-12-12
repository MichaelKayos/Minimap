<script setup lang="ts">
/**
 * Die zweite Zeile unter dem Namen in der Ansicht eines Worktrees
 * (worktree-management/16): Commit, wann der neueste Commit des Branches war,
 * wie viele Commits der Basis fehlen, eine fremde Sperre, dazu der Ordner mit
 * „Pfad kopieren“. Was Git noch nicht sagte, fehlt still; das Lesen zeigt der
 * Abschnitt unter dem Raster (WorktreeDetails.vue).
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { headFacts } from '../../sessions/worktree-details'
import { useWorktreeDetailsStore } from '../../stores/worktree-details'
import { useWorktreesStore } from '../../stores/worktrees'
import { formatTime, formatWhen } from '../../util/format'

const props = defineProps<{
  /** Der Worktree; `null` der Hauptordner. */
  path: string | null
  /** Der Ordner, wie Git ihn nennt; beim Hauptordner der der Umgebung. */
  folder: string
}>()

const t = useMessages()
const store = useWorktreeDetailsStore()
const worktrees = useWorktreesStore()

const facts = computed(() => {
  const read = store.readOf(props.path)
  return read?.kind === 'read' ? headFacts(read.details) : undefined
})
const parts = computed(() => [facts.value?.behind, facts.value?.locked].filter((part): part is string => !!part))
</script>

<template>
  <p class="worktree-facts">
    <template v-if="facts?.head">
      <span class="mono head">{{ facts.head }}</span>
      <span class="separator" aria-hidden="true">·</span>
    </template>
    <template v-if="facts?.lastCommit !== undefined">
      <time
        class="last-commit"
        :datetime="new Date(facts.lastCommit).toISOString()"
        :title="formatTime(facts.lastCommit)"
        >{{ formatWhen(facts.lastCommit) }}</time
      >
      <span class="separator" aria-hidden="true">·</span>
    </template>
    <template v-for="part in parts" :key="part">
      <span class="fact">{{ part }}</span>
      <span class="separator" aria-hidden="true">·</span>
    </template>
    <!-- Ordner und „Pfad kopieren“ brechen zusammen um, der Knopf nie allein. -->
    <span class="place">
      <bdi class="mono folder">{{ folder }}</bdi>
      <button type="button" class="copy" @click="worktrees.copyPath(folder)">
        {{ t.sidebar.worktreeList.menu.copyPath }}
      </button>
    </span>
  </p>
</template>

<style scoped>
.worktree-facts {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  margin: -11px 0 17px;
  color: var(--hidden);
  font-size: var(--text-s);
}

.place {
  display: flex;
  align-items: baseline;
  min-width: 0;
}

.folder {
  min-width: 0;
  overflow-wrap: anywhere;
}

.separator {
  margin-inline: 6px;
}

.mono {
  font-family: var(--mono);
}

.fact {
  color: var(--muted);
}

.copy {
  flex-shrink: 0;
  margin-inline-start: 8px;
  white-space: nowrap;
  padding: 1px 6px;
  color: var(--hidden);
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  font: inherit;
  cursor: pointer;
}

.copy:hover {
  color: var(--text);
  background: var(--hover);
}
</style>
