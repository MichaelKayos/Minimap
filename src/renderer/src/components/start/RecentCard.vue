<script setup lang="ts">
import { commandKeys } from '../../../../shared/commands'
import type { RecentEnvironment } from '../../../../shared/environment'
import type { SessionOverview } from '../../../../shared/session'
import { api } from '../../app/api'
import { formatTime, formatWhen } from '../../util/format'
import { useMessages } from '../../composables/use-i18n'
import { statusClass, statusHint, sessionStatusWord } from '../../sessions/status'
import AppIcon from '../ui/AppIcon.vue'
import StartCardLabel from './StartCardLabel.vue'

/** Ein zuletzt geöffneter Ordner auf der Startseite, mit seiner Übersicht, soweit es eine gibt. */
defineProps<{
  environment: RecentEnvironment
  overview?: SessionOverview | undefined
  /** Der Ordner, der gerade geöffnet wird. Solange geht keine Karte. */
  opening?: string | undefined
}>()
defineEmits<{ open: []; forget: [] }>()
const t = useMessages()
const forgetKey = commandKeys(api.host.id, 'recent-forget')
</script>

<template>
  <li>
    <!-- Ein fehlender Ordner öffnet nichts. Die Karte sagt es und bietet das Entfernen an (U19). -->
    <div v-if="environment.missing" class="card missing">
      <AppIcon name="folder" class="folder" />
      <StartCardLabel :name="environment.name" :path="environment.path">
        <span class="card-details missing-note">{{ t.start.missing }}</span>
      </StartCardLabel>
      <button
        type="button"
        class="button remove-missing"
        data-entry
        @click="$emit('forget')"
        @keydown.delete.prevent="$emit('forget')"
      >
        {{ t.start.forget }}
      </button>
    </div>
    <template v-else>
      <button
        type="button"
        class="card"
        :class="statusClass(overview?.status)"
        :disabled="opening !== undefined"
        :aria-busy="opening === environment.path"
        :aria-keyshortcuts="forgetKey"
        data-entry
        @click="$emit('open')"
        @keydown.delete.prevent="$emit('forget')"
      >
        <AppIcon name="folder" class="folder" />
        <StartCardLabel :name="environment.name" :path="environment.path">
          <span class="card-details">
            <template v-if="overview">
              <span>{{ t.start.sessionCount(overview.count) }}</span>
              <span v-if="overview.status" class="state-word" :title="statusHint(overview.status)">
                <span class="status-dot" aria-hidden="true"></span>
                <span class="status-word">{{ sessionStatusWord(overview.status) }}</span>
              </span>
            </template>
            <!-- Ohne Übersicht keine Zahl, kein „–“ (L3). -->
            <time :datetime="new Date(environment.openedAt).toISOString()" :title="formatTime(environment.openedAt)">
              {{ formatWhen(environment.openedAt) }}
            </time>
          </span>
        </StartCardLabel>
        <!-- Platz für ✕, das über der Karte liegt: Name und Pfad laufen nicht darunter. -->
        <span class="forget-slot" aria-hidden="true"></span>
        <span v-if="opening === environment.path" class="spinner" aria-hidden="true"></span>
        <AppIcon v-else name="right" class="arrow" />
      </button>
      <button
        type="button"
        class="button quiet forget"
        :aria-label="t.start.forgetNamed(environment.name)"
        :title="t.start.forget"
        :disabled="opening !== undefined"
        @click="$emit('forget')"
      >
        <AppIcon name="close" class="small" />
      </button>
    </template>
  </li>
</template>

<style scoped>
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
  cursor: pointer;
  transition:
    background-color 120ms ease,
    border-color 120ms ease;
}

.card:hover:not(:disabled) {
  background: var(--hover);
  border-color: var(--line-hover);
}

.card:disabled {
  cursor: wait;
}

/* Eine Session in diesem Ordner braucht dich: der Rahmen der Kachel, das Wort steht in der Zeile. */
.card.status-needs-you {
  background: var(--amber-bg);
  border-color: var(--amber-line-strong);
}

.card.status-needs-you:hover:not(:disabled) {
  background: var(--amber-bg-strong);
}

.card.missing {
  cursor: default;
}

.card.missing .folder {
  color: var(--hidden);
}

.missing-note {
  color: var(--red);
  font-weight: 600;
}

.forget-slot {
  flex: none;
  width: 28px;
}

/* Ruhig, bis die Zeile gemeint ist: beim Zeigen auf die Karte oder mit der Tastatur. */
.forget {
  position: absolute;
  top: 50%;
  right: 41px;
  width: 30px;
  min-height: 30px;
  height: 30px;
  padding: 0;
  transform: translateY(-50%);
  opacity: 0;
  transition: opacity 120ms ease;
}

.cards li:hover .forget,
.forget:focus-visible {
  opacity: 1;
}

/* Name und Pfad: StartCardLabel.vue. */
.card-details {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 0;
  margin-top: 2px;
  color: var(--muted);
  font-size: var(--text-s);
}

/* Der Punkt zwischen den Angaben entfällt, wenn eine Angabe fehlt. */
.card-details > * + *::before {
  content: '·';
  margin: 0 6px;
  color: var(--hidden);
}

.state-word {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

/* Der Punkt selbst: `.status-dot` in StartPage.vue. */
.card-details > .state-word::before {
  margin-right: 1px;
}

.card-details time {
  font-variant-numeric: tabular-nums;
}

.folder,
.arrow {
  color: var(--muted);
}

.card:hover:not(:disabled) .arrow,
.card:focus-visible .arrow {
  color: var(--accent);
}

/* Der Kreis selbst: `.spinner` in styles/utilities.css. Mit dem Rand so breit wie der Pfeil, den er ersetzt. */
.spinner {
  width: 14px;
  height: 14px;
  margin: 1px;
  box-sizing: border-box;
}

@media (prefers-reduced-motion: reduce) {
  .card,
  .forget {
    transition: none;
  }
}
</style>
