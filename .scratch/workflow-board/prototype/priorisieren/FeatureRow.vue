<script setup lang="ts">
/**
 * Entwurf (workflow-board/62): die echte `FeatureRow.vue`, rechts mit Platz für den Schalter „Autopilot“ neben dem
 * ⋯-Knopf (Q116, `AutopilotSwitch.vue`). Sonst unverändert; beim Bau ersetzt sie das Original.
 *
 * Eine Zeile der Feature-Übersicht: Name, Beschreibung und Ordner, rechts wer
 * dich braucht und der Fortschritt der Tickets. Ein Klick öffnet das Board
 * (am Aufrufer, auf dem Knopf). Rechts bleibt Platz für den ⋯-Knopf daneben (FeatureList.vue).
 */
import { computed } from 'vue'
import type { Feature } from '@src/shared/workflow/model'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { useWorkflowSessionsStore } from '@src/renderer/src/stores/workflow-sessions'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import EpicChips from '@src/renderer/src/components/workflow/EpicChips.vue'
import EpicStand from '@src/renderer/src/components/workflow/EpicStand.vue'
import type { FeatureStats } from '@src/renderer/src/workflow/feature-list'

/** `epic`: der Titel seines Epics für die Zeile „in <Epic>“ (flache Suche, workflow-board/49). */
const props = defineProps<{
  feature: Feature
  stats: FeatureStats
  epic?: string | undefined
}>()

const boardSessions = useWorkflowSessionsStore()
const t = useMessages()

const attention = computed(() => boardSessions.attentionOf(props.feature.id))
</script>

<template>
  <button type="button" class="feature-row" :class="{ sunset: feature.sunset, 'needs-you': attention.needsYou }">
    <span class="label">
      <span class="name">
        <strong>{{ feature.title }}</strong>
        <span v-if="feature.sunset" class="badge">{{ t.workflow.features.sunsetBadge }}</span>
      </span>
      <span v-if="feature.description" class="description">{{ feature.description }}</span>
      <span v-if="epic" class="in-epic">{{ t.workflow.features.epics.inEpic }} <b>{{ epic }}</b></span>
      <span class="path truncate">{{ feature.path }}/</span>
    </span>
    <span class="progress">
      <EpicChips :attention="attention" />
      <EpicStand :sums="stats" />
    </span>
    <span class="visually-hidden">{{ t.workflow.features.openSuffix }}</span>
    <AppIcon name="arrow" class="go" />
  </button>
</template>

<style scoped>
/* Die Zeile als leise Karte, Abstand statt Trennlinien (FeatureList.vue). */
.feature-row {
  --meta: clamp(240px, 30%, 300px);
  display: grid;
  grid-template-columns: minmax(0, 1fr) var(--meta) 16px;
  align-items: center;
  gap: 12px 16px;
  box-sizing: border-box;
  width: 100%;
  padding: 12px 142px 12px 16px;
  font: inherit;
  color: inherit;
  text-align: left;
  background: transparent;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: pointer;
  transition:
    background-color 120ms ease,
    border-color 120ms ease;
}

/* Offenes Kontextmenü: Die Zeile bleibt markiert, solange es zu ihr gehört. */
.feature-row:hover,
.feature-row.menu-open {
  background: var(--hover);
  border-color: var(--line-hover);
}

/* Eine Session in diesem Feature braucht dich: der Rahmen der Kachel, das Wort steht im Chip. */
.feature-row.needs-you {
  background: var(--amber-bg);
  border-color: var(--amber-line-strong);
}

.feature-row.needs-you:hover {
  background: var(--amber-bg-strong);
}

.label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.name {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  min-width: 0;
}

.name strong {
  font-size: var(--text-base);
  font-weight: 600;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.badge {
  padding: 0 8px;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.5;
  white-space: nowrap;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-round);
}

.description {
  display: -webkit-box;
  overflow: hidden;
  color: var(--muted);
  font-size: var(--text-m);
  line-height: 1.45;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

.path {
  color: var(--hidden);
  font-family: var(--mono);
  font-size: var(--text-s);
}

/* Bei der Suche: in welchem Epic das Feature liegt. */
.in-epic {
  color: var(--muted);
  font-size: var(--text-s);
}

.in-epic b {
  color: var(--text);
  font-weight: 600;
}

/* Auf Hover reicht `hidden` nicht für 4.5:1. */
.feature-row:hover .path,
.feature-row.needs-you .path {
  color: var(--muted);
}

/* Rechts: wer dich braucht, dann der Fortschritt und die Zähler. */
.progress {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
  min-width: 0;
}

.go {
  color: var(--hidden);
  transition:
    color 120ms ease,
    transform 120ms ease;
}

.feature-row:hover .go,
.feature-row:focus-visible .go {
  color: var(--accent);
  transform: translateX(2px);
}

/* Eingestellt: zurückgenommen, aber lesbar. */
.feature-row.sunset .name strong {
  color: var(--muted);
}

.feature-row.sunset :deep(.bar .done),
.feature-row.sunset :deep(.bar .stuck) {
  background: var(--hidden);
}

/* Schmal bis mittel: Zähler und Balken wandern unter den Namen. */
@container workflow (max-width: 720px) {
  .feature-row {
    grid-template-columns: minmax(0, 1fr) 16px;
    padding: 12px 138px 12px 12px;
  }

  .go {
    grid-row: 1;
    grid-column: 2;
    align-self: start;
    margin-top: 2px;
  }

  .progress {
    grid-row: 2;
    grid-column: 1 / 3;
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
  }

  .progress .attention {
    justify-content: flex-start;
  }

  .progress :deep(.bar) {
    flex: 0 1 120px;
    min-width: 48px;
  }

  .progress :deep(.counts) {
    justify-content: flex-start;
  }

  .progress :deep(.none) {
    text-align: start;
  }
}

@media (prefers-reduced-motion: reduce) {
  .feature-row,
  .go {
    transition: none;
  }

  .feature-row:hover .go,
  .feature-row:focus-visible .go {
    transform: none;
  }
}
</style>
