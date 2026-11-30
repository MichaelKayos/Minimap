<script setup lang="ts">
import { computed, onUnmounted, useTemplateRef, watch } from 'vue'
import { hostAppPhrases, type Session } from '../../../shared/session'
import { timeFormat } from '../format'
import { locationWord, statusClass, statusWord } from '../status'
import { canOpen, useTerminalsStore } from '../stores/terminals'
import RenameButton from './RenameButton.vue'
import SubagentList from './SubagentList.vue'

const props = defineProps<{ session: Session }>()
const emit = defineEmits<{ open: [] }>()

const terminals = useTerminalsStore()
const hasTerminal = computed(() => terminals.openIds.includes(props.session.id))
// Auch die Meldung eines gescheiterten Terminals soll man öffnen können.
const openable = computed(() => hasTerminal.value || canOpen(props.session))

const slot = useTemplateRef('slot')
watch(slot, (element) => terminals.setTileSlot(props.session.id, element ?? undefined), {
  flush: 'post'
})
onUnmounted(() => terminals.setTileSlot(props.session.id, undefined))

function open(): void {
  if (openable.value) emit('open')
}
</script>

<template>
  <article
    class="tile session"
    :class="[statusClass(session.status), { openable, 'has-live': hasTerminal }]"
    :role="openable ? 'button' : undefined"
    :tabindex="openable ? 0 : undefined"
    @click="open"
    @contextmenu.prevent="terminals.showMenu(session)"
    @keydown.enter.prevent="open"
    @keydown.space.prevent="open"
  >
    <div class="heading">
      <h2 class="title" :title="session.title">{{ session.title ?? '–' }}</h2>
      <RenameButton :session="session" />
    </div>
    <p class="facts">
      <span class="status-word" title="Status">
        {{ statusWord(session.status) }}
      </span>
      <span class="model" title="Model">{{ session.model ?? '–' }}</span>
      <time title="Letzte Aktivität">{{ timeFormat.format(session.lastActivity) }}</time>
    </p>
    <p class="message">{{ session.lastMessage ?? '–' }}</p>
    <!-- Hierher zieht das Live-Terminal der Session. -->
    <div v-if="hasTerminal" ref="slot" class="live"></div>
    <p v-else-if="session.location === 'app'" class="elsewhere">In einem anderen Fenster offen.</p>
    <p v-else-if="session.hostApp" class="elsewhere">
      Läuft {{ hostAppPhrases[session.hostApp] }}. Hier nur zum Lesen.
    </p>
    <p v-else-if="session.location === 'terminal'" class="elsewhere">
      Im Terminal <code>/bg</code> tippen, dann erscheint sie hier live.
    </p>
    <p v-else-if="session.location === 'nowhere'" class="transcript">
      {{ session.recentMessages?.join('\n') ?? 'Kein Verlauf vorhanden.' }}
    </p>
    <SubagentList :subagents="session.subagents" />
    <p class="location" title="Ort">
      {{ locationWord(session.location) }}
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
.elsewhere,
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

/* ✎ steht oben rechts neben dem Titel. */
.heading {
  display: flex;
  flex-shrink: 0;
  align-items: flex-start;
  justify-content: space-between;
  gap: 6px;
}

.title {
  min-width: 0;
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

/* Neben dem Terminal reichen zwei Zeilen Nachricht. */
.has-live .message {
  flex-shrink: 0;
  -webkit-line-clamp: 2;
}

/* Von Rand zu Rand, in der Farbe des Terminals. */
.live {
  position: relative;
  flex: 1;
  min-height: 0;
  margin: 0 -12px;
  background: #1e1e1e;
}

.elsewhere {
  color: #9d9d9d;
  font-size: 12px;
}

/* Die letzten Zeilen unten, grau; was nicht passt, fällt oben weg. */
.transcript {
  flex: 1;
  min-height: 0;
  margin: 0;
  overflow: hidden;
  color: #7a7a7a;
  font-size: 12px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

/* Immer unten auf der Kachel. */
.location {
  flex-shrink: 0;
  margin-top: auto;
  color: #9d9d9d;
  font-size: 11px;
}
</style>
