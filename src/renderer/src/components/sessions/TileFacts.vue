<script setup lang="ts">
/**
 * Die Zeile der Angaben auf der Kachel (SessionTile.vue): Statuswort mit
 * Punkt, der Name des Worktrees direkt danach (Q27), Model und letzte
 * Aktivität. Ohne Worktree steht die Zeile wie vor worktree-management/08.
 */
import { formatTime, formatWhen } from '../../shell/format'
import { useMessages } from '../../composables/use-i18n'
import WorktreeName from './WorktreeName.vue'

defineProps<{
  status: string
  /** Der Satz aus dem Glossar zum Status. */
  statusTitle: string
  /** Leer im Hauptordner, ohne Git und in der Ansicht des Worktrees. */
  worktree: string
  model?: string | undefined
  modelText?: string | undefined
  /** Ohne Zeit: eine neue Session, die die Liste noch nicht kennt. */
  lastActivity?: number | undefined
  now: number
}>()

const t = useMessages()
</script>

<template>
  <p class="facts" :class="{ 'with-worktree': worktree }">
    <span class="status-word" :class="{ empty: !status }" :title="statusTitle">{{ status }}</span>
    <!-- Gekürzt trägt der Tooltip den ganzen Namen. -->
    <WorktreeName v-if="worktree" :name="worktree" :title="worktree" />
    <span class="model" :title="model">{{ modelText }}</span>
    <time
      v-if="lastActivity !== undefined"
      :datetime="new Date(lastActivity).toISOString()"
      :title="`${t.environment.tile.lastActivity}: ${formatTime(lastActivity)}`"
      >{{ formatWhen(lastActivity, now) }}</time
    >
  </p>
</template>

<style scoped>
.facts {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 0 8px;
  align-items: baseline;
  margin: 0;
  overflow-wrap: anywhere;
  color: var(--muted);
  font-size: var(--text-s);
}

/* Mit Worktree eine Spalte mehr, direkt nach dem Status; ohne bleibt die Zeile wie zuvor. */
.facts.with-worktree {
  grid-template-columns: auto minmax(0, max-content) minmax(0, 1fr) auto;
}

.status-word {
  display: inline-flex;
  gap: 5px;
  align-items: center;
}

.status-word::before {
  /* Im Flex ohne Wirkung; mit Worktree (inline, unten) braucht der Punkt sie für seine Größe. */
  display: inline-block;
  width: 7px;
  height: 7px;
  flex: none;
  background: currentColor;
  border-radius: 50%;
  content: '';
}

/* Ohne Statuswort auch kein Punkt, mit und ohne Worktree: Die Farbe steht nie allein. */
.status-word.empty::before {
  display: none;
}

/*
 * Mit Worktree inline statt Flex: So teilt das Statuswort die Grundlinie mit
 * dem Namen des Worktrees. Ein Flex-Element mit dem Punkt als erstem Kind nähme
 * dessen Unterkante als Grundlinie, dann stünde es tiefer. Ohne Worktree bricht
 * das Statuswort um wie zuvor.
 */
.with-worktree .status-word {
  display: inline;
  white-space: nowrap;
}

.with-worktree .status-word::before {
  margin-inline-end: 5px;
  vertical-align: 1px;
}

.worktree {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

time {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* Model und Zeit sind zwei Angaben, nicht eine (F13). */
.model:not(:empty) + time::before {
  margin-inline-end: 8px;
  content: '·';
}

.model {
  max-width: 100%;
  overflow: hidden;
  text-align: right;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Im Kontrastmodus von Windows fällt die Füllung weg; der Rand hält den Punkt sichtbar (U25). */
@media (forced-colors: active) {
  .status-word::before {
    border: 1px solid CanvasText;
  }
}
</style>
