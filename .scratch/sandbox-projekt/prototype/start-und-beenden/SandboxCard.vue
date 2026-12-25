<script setup lang="ts">
/**
 * Ein Sandbox-Projekt in der Liste der Startseite (sandbox-projekt/03, 06). Beim Bauen wird daraus eine Form von
 * RecentCard.vue: dieselbe Karte mit dem Chip „Sandbox“ in der Zeile der Angaben; verwaist oder nicht gelöscht
 * öffnet sie nicht, sondern bietet „Behalten …“ und „Löschen“, wie die Karte eines fehlenden Ordners ihr Entfernen.
 */
import { computed } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import StartCardLabel from '@src/renderer/src/components/start/StartCardLabel.vue'
import { formatTime, formatWhen } from '@src/renderer/src/util/format'
import type { SandboxEntry } from './daten'
import type { SandboxTexts } from './texte'

const props = defineProps<{ entry: SandboxEntry; t: SandboxTexts }>()
defineEmits<{ open: []; keep: []; remove: [] }>()

const loose = computed(() => props.entry.held !== 'open')
const word = computed(() => (props.entry.held === 'orphaned' ? props.t.orphaned : props.t.notDeleted))
</script>

<template>
  <li>
    <div v-if="loose" class="card status-needs-you" data-entry>
      <AppIcon name="folder" class="folder" />
      <StartCardLabel :name="entry.name" :path="entry.path">
        <span class="card-details">
          <span class="chip">{{ t.chip }}</span>
          <span class="state-word status-label">
            <span class="status-dot" aria-hidden="true"></span>
            <span class="status-word">{{ word }}</span>
          </span>
          <span v-if="entry.outside">{{ t.outside }}</span>
          <span>{{ entry.changes ? t.changes(entry.changes) : t.unchanged }}</span>
          <span v-if="entry.worktrees">{{ t.worktrees(entry.worktrees) }}</span>
        </span>
      </StartCardLabel>
      <span class="actions">
        <button type="button" class="button" @click="$emit('keep')">{{ t.keep }}</button>
        <button type="button" class="button quiet" :disabled="entry.outside" @click="$emit('remove')">
          {{ t.remove }}
        </button>
      </span>
    </div>
    <button v-else type="button" class="card" data-entry @click="$emit('open')">
      <AppIcon name="folder" class="folder" />
      <StartCardLabel :name="entry.name" :path="entry.path">
        <span class="card-details">
          <span class="chip">{{ t.chip }}</span>
          <span v-if="entry.sessions" class="state-word status-label status-running">
            <span class="status-dot" aria-hidden="true"></span>
            <span class="status-word">{{ t.sessions(entry.sessions) }}</span>
          </span>
          <span>{{ entry.changes ? t.changes(entry.changes) : t.unchanged }}</span>
          <time :datetime="new Date(entry.openedAt).toISOString()" :title="formatTime(entry.openedAt)">
            {{ formatWhen(entry.openedAt) }}
          </time>
        </span>
      </StartCardLabel>
      <AppIcon name="right" class="arrow" />
    </button>
  </li>
</template>

<style scoped>
/* Wie RecentCard.vue; beim Bauen teilen sich beide diese Regeln. */
.card {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding: 12px 14px;
  font: inherit;
  color: inherit;
  text-align: left;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

button.card {
  cursor: pointer;
}

button.card:hover {
  background: var(--hover);
  border-color: var(--line-hover);
}

.card.status-needs-you {
  background: var(--amber-bg);
  border-color: var(--amber-line-strong);
}

.card-details {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 0;
  margin-top: 2px;
  color: var(--muted);
  font-size: var(--text-s);
}

.card-details > * + *::before {
  content: '·';
  margin: 0 6px;
  color: var(--hidden);
}

.card-details > .state-word::before {
  margin-right: 1px;
}

.card-details time {
  font-variant-numeric: tabular-nums;
}

/* Der Chip sagt, was die Karte ist, kein Zustand: ruhig, ohne Farbe. */
.chip {
  display: inline-flex;
  align-items: center;
  min-height: 18px;
  padding: 0 5px;
  color: var(--text);
  border: 1px solid var(--line-hover);
  border-radius: var(--radius-s);
}

.actions {
  display: inline-flex;
  flex: none;
  gap: 6px;
}

.folder,
.arrow {
  color: var(--muted);
}

button.card:hover .arrow,
button.card:focus-visible .arrow {
  color: var(--accent);
}

@media (max-width: 560px) {
  .card.status-needs-you {
    flex-wrap: wrap;
  }
}
</style>
