<script setup lang="ts">
/**
 * Die Vorschau vor „Übernehmen“ (design-systems/09, D27, wie im Clickdummy
 * und wie StudioHandoffPreview): je Prototyp seine Session mit Statuswort und
 * was geschieht (senden, einreihen, fortsetzen und senden, ohne Session). Erst
 * „n Aufträge senden“, der einzige Hauptknopf, stellt zu (Q10, N5).
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { sessionStatusWord, statusClass, titleOf } from '../../sessions/status'
import { useStudioDesignSystemApplyStore } from '../../stores/studio-design-system-apply'

const store = useStudioDesignSystemApplyStore()
const t = useMessages()
const words = computed(() => t.value.studio.designSystems.apply)
const rows = computed(() => store.previewRows)
</script>

<template>
  <section
    v-if="store.preview"
    class="apply-preview"
    :aria-label="words.preview.heading(rows.length)"
    data-apply-preview
  >
    <h3>{{ words.preview.heading(rows.length) }}</h3>
    <ul>
      <li
        v-for="row in rows"
        :key="row.id"
        :class="{ skip: row.plan === 'skip' }"
        data-apply-row
        :data-id="row.id"
        :data-plan="row.plan"
      >
        <span class="name" :title="row.name">{{ row.name }}</span>
        <span class="plan">{{ words.preview.plan[row.plan] }}</span>
        <span v-if="row.session" class="session" :class="statusClass(row.session.status)">
          <span class="status-dot" aria-hidden="true"></span>
          <span class="session-title">{{ titleOf(row.session) }}</span>
          <span class="status-word">{{ sessionStatusWord(row.session.status) }}</span>
        </span>
      </li>
    </ul>
    <div class="actions">
      <button type="button" class="button" :disabled="store.pending" @click="store.closePreview()">
        {{ t.studio.handoff.cancel }}
      </button>
      <button
        type="button"
        class="button primary"
        :disabled="!store.sendable || store.pending"
        data-apply-confirm
        @click="store.confirm()"
      >
        {{ words.preview.confirm(store.sendable) }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.apply-preview {
  display: grid;
  gap: 8px;
  padding: 10px 12px;
  background: var(--surface);
  border-bottom: 1px solid var(--line);
}

h3 {
  margin: 0;
  font-size: var(--text-m);
}

ul {
  display: grid;
  gap: 6px;
  max-height: 220px;
  margin: 0;
  padding: 0;
  overflow: auto;
  list-style: none;
}

li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 1px 8px;
}

.name {
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.plan {
  color: var(--text);
  font-size: var(--text-s);
}

.skip .plan,
.skip .name {
  color: var(--muted);
}

.session {
  display: flex;
  grid-column: 1 / -1;
  gap: 6px;
  align-items: center;
  min-width: 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.session-title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: flex-end;
}
</style>
