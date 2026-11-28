<script setup lang="ts">
import type { Session } from '../../../shared/session'
import { timeFormat } from '../format'
import { locationLabels, statusClass, statusLabels } from '../status'
import { canOpen } from '../stores/terminals'

const props = defineProps<{ session: Session }>()
const emit = defineEmits<{ open: [] }>()

function open(): void {
  if (canOpen(props.session)) emit('open')
}
</script>

<template>
  <article
    class="tile session"
    :class="[statusClass(session.status), { openable: canOpen(session) }]"
    :role="canOpen(session) ? 'button' : undefined"
    :tabindex="canOpen(session) ? 0 : undefined"
    @click="open"
    @keydown.enter.prevent="open"
    @keydown.space.prevent="open"
  >
    <h2 class="title" :title="session.title">{{ session.title ?? '–' }}</h2>
    <p class="facts">
      <span class="status-word" title="Status">
        {{ session.status ? statusLabels[session.status] : '–' }}
      </span>
      <span class="model" title="Model">{{ session.model ?? '–' }}</span>
      <time title="Letzte Aktivität">{{ timeFormat.format(session.lastActivity) }}</time>
    </p>
    <p class="message">{{ session.lastMessage ?? '–' }}</p>
    <p class="location" title="Ort">
      {{ session.location ? locationLabels[session.location] : '–' }}
    </p>
  </article>
</template>

<style scoped>
.session {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 10px 12px;
  overflow: hidden;
  background: #252526;
  border: 1px solid var(--status-color, #3c3c3c);
  border-radius: 6px;
}

.session.openable {
  cursor: pointer;
}

/* Leuchtet, Hintergrund leicht getönt. */
.session.status-needs-you {
  background: color-mix(in srgb, var(--status-color) 10%, #252526);
  box-shadow: 0 0 10px var(--status-color);
}

/* Pulsiert langsam. Nur Rahmen und Schein, der Text bleibt ruhig. */
.session.status-running {
  animation: pulse 3s ease-in-out infinite;
}

@keyframes pulse {
  0%,
  100% {
    border-color: color-mix(in srgb, var(--status-color) 35%, #252526);
    box-shadow: 0 0 0 transparent;
  }

  50% {
    border-color: var(--status-color);
    box-shadow: 0 0 8px var(--status-color);
  }
}

.session.status-ended {
  opacity: 0.55;
}

.title,
.facts,
.message,
.location {
  margin: 0;
  overflow-wrap: anywhere;
}

/* Höchstens zwei bzw. fünf Zeilen, danach „…“. */
.title,
.message {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
}

.title {
  flex-shrink: 0;
  font-size: 14px;
  -webkit-line-clamp: 2;
}

.facts {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0 8px;
  color: #9d9d9d;
  font-size: 12px;
}

.message {
  min-height: 0;
  font-size: 13px;
  -webkit-line-clamp: 4;
}

/* Immer unten auf der Kachel. */
.location {
  flex-shrink: 0;
  margin-top: auto;
  color: #9d9d9d;
  font-size: 11px;
}
</style>
