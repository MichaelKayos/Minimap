<script setup lang="ts">
/**
 * Die beendeten Sessions eines Worktrees unter seinem Raster (worktree-management/09):
 * Das Raster zeigt wie „Alle Sessions“ nur, was läuft; ein zusammengeführter
 * Worktree hat oft nur noch beendete. Zeilen wie im Session-Baum, das Statuswort
 * im zugänglichen Namen (Q32). Ein Klick öffnet die Session.
 */
import type { Session } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import { sessionStatusWord, statusClass, titleOf } from '../../sessions/status'

defineProps<{ sessions: Session[] }>()
const emit = defineEmits<{ open: [session: Session] }>()

const t = useMessages()
</script>

<template>
  <section v-if="sessions.length" class="worktree-ended" aria-labelledby="worktree-ended-title">
    <h2 id="worktree-ended-title">{{ t.environment.worktree.view.ended(sessions.length) }}</h2>
    <ul>
      <li v-for="session in sessions" :key="session.id">
        <button
          type="button"
          class="session-row"
          :class="statusClass(session.status)"
          :aria-label="`${titleOf(session)}, ${sessionStatusWord(session.status)}`"
          @click="emit('open', session)"
        >
          <span class="dot" aria-hidden="true"></span>
          <span class="title">{{ titleOf(session) }}</span>
        </button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.worktree-ended {
  box-sizing: border-box;
  width: 100%;
  padding: 0 var(--overview-padding) 36px;
}

h2 {
  margin: 0 0 6px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

ul {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(280px, 100%), 1fr));
  gap: 2px 14px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.session-row {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 100%;
  height: 30px;
  padding: 0 8px;
  color: var(--hidden);
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  font: inherit;
  font-size: var(--text-m);
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}

.session-row:hover {
  color: var(--text);
  background: var(--hover);
}

.title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.dot {
  flex: none;
  width: 7px;
  height: 7px;
  background: var(--hidden);
  border-radius: var(--radius-round);
}

@media (forced-colors: active) {
  .dot {
    forced-color-adjust: none;
    border: 1px solid CanvasText;
  }
}
</style>
