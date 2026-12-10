<script setup lang="ts">
/**
 * „Neue Session“ vorn im Raster der Ansicht eines Worktrees (worktree-management/09,
 * Q28): startet direkt in diesem Worktree (`startSessionIn` im Store, über den Start
 * aus worktree-management/04). Fehlt der Ordner, ist sie gesperrt. Im Hauptordner
 * steht stattdessen die gewohnte Karte (NewSessionCard.vue).
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorktreesStore } from '../../stores/worktrees'
import AppIcon from '../frame/AppIcon.vue'

const props = defineProps<{ path: string }>()

const t = useMessages()
const store = useWorktreesStore()
const missing = computed(() => store.worktrees.find(({ path }) => path === props.path)?.state?.kind === 'missing')
</script>

<template>
  <div class="new-card">
    <button
      type="button"
      class="new-session"
      :disabled="missing || !store.offers.startIn"
      @click="void store.startSessionIn(path)"
    >
      <span class="new-icon"><AppIcon name="plus" /></span>
      {{ t.environment.worktree.view.newSession }}
    </button>
  </div>
</template>

<style scoped>
/* Wie die Karte in NewSessionCard.vue, ohne Optionen und Vorlagen. */
.new-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 178px;
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-l);
  background: var(--inset);
}

.new-session {
  display: grid;
  justify-items: center;
  gap: 8px;
  padding: 16px;
  color: var(--text);
  background: transparent;
  border: 0;
  font-size: var(--text-l);
  font-weight: 670;
  cursor: pointer;
}

.new-session::after {
  position: absolute;
  inset: 0;
  border-radius: var(--radius-l);
  content: '';
}

.new-session:focus-visible {
  outline: 0;
}

.new-session:focus-visible::after {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.new-card:has(.new-session:not(:disabled)):hover {
  border-color: var(--line-accent);
  background: var(--accent-bg);
}

.new-session:disabled {
  color: var(--muted);
  cursor: default;
}

.new-icon {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: var(--radius-m);
  color: var(--accent);
  background: var(--selected);
}

@container (max-width: 560px) {
  .new-card {
    min-height: 116px;
  }
}
</style>
