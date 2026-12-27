<script setup lang="ts">
/**
 * Vorschau vor „Übernehmen“ (F4, F16), wie StudioHandoffPreview: je Prototyp seine Session mit Statuswort und was
 * geschieht (senden, einreihen, fortsetzen und senden, ohne Session). Erst „Auftrag senden“ stellt zu (Q10, N5).
 */
import { computed } from 'vue'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { sessionStatusWord, statusClass } from '@src/renderer/src/sessions/status'
import { useModel } from './model'

const { model, t } = useModel()
const app = useMessages()
const s = model.state
const rows = computed(() =>
  (s.preview?.ids ?? []).flatMap((id) => {
    const p = model.prototype(id)
    return p ? [{ p, plan: model.plan(p) }] : []
  })
)
const sendable = computed(() => rows.value.filter((row) => row.plan !== 'skip').length)
</script>

<template>
  <section v-if="s.preview" class="apply-preview" :aria-label="t.preview.heading(rows.length)">
    <h3>{{ t.preview.heading(rows.length) }}</h3>
    <ul>
      <li v-for="{ p, plan } in rows" :key="p.id" :class="{ skip: plan === 'skip' }">
        <span class="name">{{ p.name }}</span>
        <span class="plan">{{ t.preview.plan[plan] }}</span>
        <span v-if="p.session" class="session" :class="statusClass(p.session.status)">
          <span class="status-dot" aria-hidden="true"></span>
          <span class="session-title">{{ p.session.title }}</span>
          <span class="status-word">{{ sessionStatusWord(p.session.status) }}</span>
        </span>
      </li>
    </ul>
    <div class="actions">
      <button type="button" class="button" @click="s.preview = null">{{ app.studio.handoff.cancel }}</button>
      <button type="button" class="button primary" :disabled="!sendable" @click="model.confirm()">
        {{ t.preview.confirm(sendable) }}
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
  grid-column: 1 / -1;
  display: flex;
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
