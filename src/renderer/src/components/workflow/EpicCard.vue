<script setup lang="ts">
/**
 * Ein Epic als Karte der Übersicht (workflow-board/49): ein Behälter, keine
 * Feature-Karte mit Lücke. Stapel-Symbol, Titel eine Stufe größer, „Epic · n
 * Features“, eine Zeile Beschreibung, darunter nur bei Bedarf, wer dich braucht
 * oder läuft; rechts der Stand über alle Tickets. Die Höhe hängt nicht von der
 * Zahl der Features ab. Ein Klick öffnet das Epic (am Aufrufer, auf dem Knopf).
 * `compact` (Suche): keine Namen, die Features stehen darunter; rechts die Chips.
 */
import { computed } from 'vue'
import { attentionLine, type EpicCard } from '../../../../shared/workflow/backlog'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../frame/AppIcon.vue'
import EpicChips from './EpicChips.vue'
import EpicStand from './EpicStand.vue'

const props = defineProps<{ card: EpicCard; compact?: boolean }>()

const t = useMessages()
const words = computed(() => t.value.workflow.features.epics)
const line = computed(() => (props.compact ? {} : attentionLine(props.card)))
const hasLine = computed(() => !!line.value.needsYou || !!line.value.running)
</script>

<template>
  <button type="button" class="epic-card" :class="{ 'needs-you': card.sums.needsYou }">
    <span class="epic-head">
      <span class="epic-glyph" :class="{ unknown: !card.listed }" aria-hidden="true">
        <AppIcon :name="card.listed ? 'layers' : 'warning'" />
      </span>
      <span class="label">
        <span class="epic-title">
          <strong :class="card.listed ? undefined : 'id'">{{ card.title }}</strong>
          <span class="kind"
            >{{ words.kind(card.members.length) }}<template v-if="!card.listed"> · {{ words.unlisted }}</template></span
          >
        </span>
        <span v-if="card.listed && card.description" class="description">{{ card.description }}</span>
        <span v-else-if="!card.listed" class="description epic-note">{{ words.unlistedNote }}</span>
        <span v-if="hasLine" class="epic-attention">
          <span v-if="line.needsYou" class="grp">
            <span class="chip status-needs-you">
              <span class="dot" aria-hidden="true"></span>
              <span class="status-word">{{ words.needsYou }}</span>
            </span>
            <span class="names">{{ line.needsYou.names.join(', ') }}</span>
            <span v-if="line.needsYou.more" class="more">{{ words.more(line.needsYou.more) }}</span>
          </span>
          <span v-if="line.running" class="grp">
            <span class="chip status-running">
              <span class="dot" aria-hidden="true"></span>
              <span class="status-word">{{ words.running }}</span>
            </span>
            <span class="names">{{ line.running.names.join(', ') }}</span>
            <span v-if="line.running.more" class="more">{{ words.more(line.running.more) }}</span>
          </span>
        </span>
      </span>
      <span class="progress">
        <span v-if="card.state === 'empty'" class="epic-state">{{ words.noFeatures }}</span>
        <span v-else-if="card.state === 'all-sunset'" class="epic-state">{{ words.allSunset }}</span>
        <template v-else>
          <EpicChips v-if="compact" :attention="card.sums" />
          <EpicStand :sums="card.sums" />
        </template>
      </span>
      <AppIcon name="arrow" class="go" />
    </span>
    <span class="visually-hidden">, {{ words.openSuffix }}</span>
  </button>
</template>

<style scoped>
/*
 * Fläche `surface` mit stärkerem Rahmen: ein Behälter, kein Feature mit Lücke.
 * Kein Gelb für die Fläche wie bei einer Feature-Karte, nur der Rahmen.
 */
.epic-card {
  display: block;
  box-sizing: border-box;
  width: 100%;
  padding: 14px 48px 12px 16px;
  font: inherit;
  color: inherit;
  text-align: left;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-l);
  cursor: pointer;
  transition:
    background-color 120ms ease,
    border-color 120ms ease;
}

.epic-card:hover {
  background: var(--hover);
  border-color: var(--line-hover);
}

.epic-card.needs-you {
  border-color: var(--amber-line-strong);
}

.epic-card.needs-you:hover {
  background: var(--amber-bg);
}

.epic-head {
  display: grid;
  grid-template-columns: 36px minmax(0, 1fr) clamp(240px, 30%, 300px) 16px;
  align-items: center;
  gap: 12px 16px;
}

.epic-glyph {
  display: grid;
  place-items: center;
  align-self: start;
  width: 36px;
  height: 36px;
  color: var(--accent);
  background: var(--accent-bg);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

.epic-glyph .ui-icon {
  width: 18px;
  height: 18px;
}

.epic-glyph.unknown {
  color: var(--muted);
  background: transparent;
}

.label {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.epic-title {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 10px;
}

.epic-title strong {
  font-size: var(--text-l);
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: -0.01em;
  overflow-wrap: anywhere;
}

.epic-title strong.id {
  font-family: var(--mono);
  font-size: var(--text-base);
  font-weight: 400;
}

.kind {
  color: var(--muted);
  font-size: var(--text-s);
  white-space: nowrap;
}

.description {
  display: -webkit-box;
  overflow: hidden;
  color: var(--muted);
  font-size: var(--text-m);
  line-height: 1.45;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
  line-clamp: 1;
}

/* Wer im Epic dich braucht oder läuft: eine Zeile, höchstens zwei Namen je Gruppe. */
.epic-attention {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 16px;
  margin-top: 4px;
  font-size: var(--text-s);
}

.grp {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.chip {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}

.chip .dot {
  width: 7px;
  height: 7px;
  background: var(--status-color);
  border-radius: var(--radius-round);
}

.names {
  color: var(--text);
  overflow-wrap: anywhere;
}

.more {
  color: var(--muted);
}

/* Rechts: der Stand der Tickets. */
.progress {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
  min-width: 0;
}

.epic-state {
  color: var(--muted);
  font-size: var(--text-s);
  text-align: end;
}

.go {
  color: var(--hidden);
  transition:
    color 120ms ease,
    transform 120ms ease;
}

.epic-card:hover .go,
.epic-card:focus-visible .go {
  color: var(--accent);
  transform: translateX(2px);
}

/* Schmal bis mittel: der Stand wandert unter den Namen. */
@container workflow (max-width: 720px) {
  .epic-head {
    grid-template-columns: 36px minmax(0, 1fr) 16px;
  }

  .progress {
    grid-row: 2;
    grid-column: 1 / -1;
  }

  .epic-card {
    padding-right: 44px;
    padding-left: 12px;
  }

  .epic-state {
    text-align: start;
  }
}

@media (prefers-reduced-motion: reduce) {
  .epic-card,
  .go {
    transition: none;
  }

  .epic-card:hover .go,
  .epic-card:focus-visible .go {
    transform: none;
  }
}

@media (forced-colors: active) {
  .chip .dot {
    border: 1px solid CanvasText;
  }
}
</style>
