<script setup lang="ts">
/**
 * Der Kopf einer Karte im Umfang: Symbol, Kennung und Titel, der bei Epic und Feature zu seinem Board führt; der Pfeil
 * eines Epics klappt seine Features auf.
 */
import { computed } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import { kindIcons, type ScopeCard } from '../../../workflow/releases-view'
import AppIcon from '../../ui/AppIcon.vue'
import ScopeTitle from './ScopeTitle.vue'

const props = defineProps<{ card: ScopeCard }>()
const open = defineModel<boolean>('open', { required: true })

const t = useMessages()
const words = computed(() => t.value.workflow.releases)
const reference = computed(() => (props.card.kind === 'ticket' ? props.card.tickets[0]?.reference : undefined))
const icon = computed(() => (props.card.found ? kindIcons[props.card.kind] : 'warning'))
const features = computed(() => t.value.workflow.features.count(props.card.members.length))
</script>

<template>
  <div class="top">
    <span v-if="card.found && card.kind === 'epic'" class="epic-sign" aria-hidden="true"><AppIcon :name="icon" /></span>
    <AppIcon v-else :name="icon" class="kind-icon" />
    <span class="name">
      <span v-if="reference" class="reference">{{ reference }}</span>
      <ScopeTitle v-if="card.found && card.kind !== 'ticket'" :kind="card.kind" :id="card.id" :title="card.title" />
      <strong v-else :class="{ id: !card.found }">{{ card.title }}</strong>
      <span v-if="!card.found" class="kind">{{ words.common.kind[card.kind] }}</span>
      <span v-else-if="card.kind === 'epic'" class="kind">{{ words.common.kind.epic }} · {{ features }}</span>
    </span>
    <button
      v-if="card.found && card.kind === 'epic'"
      type="button"
      class="icon-button fold"
      :aria-expanded="open"
      :aria-label="features"
      @click="open = !open"
    >
      <AppIcon name="down" class="chevron" :class="{ open }" />
    </button>
  </div>
</template>

<style scoped>
.top {
  display: flex;
  flex: 1;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
}

/* Klein wie eine Karte: das Zeichen der Epic-Karte im Feature Backlog (`EpicCard.vue`). */
.epic-sign {
  display: grid;
  flex: none;
  place-items: center;
  width: 28px;
  height: 28px;
  color: var(--accent);
  background: var(--accent-bg);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-s);
}

.kind-icon {
  flex: none;
  width: 16px;
  height: 16px;
  margin-top: 2px;
  color: var(--muted);
}

.name {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: flex-start;
  min-width: 0;
}

.name :is(strong, .scope-title) {
  font-size: var(--text-base);
  font-weight: 600;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.name strong.id,
.reference {
  font-family: var(--mono);
  font-size: var(--text-s);
  font-weight: 400;
}

.kind,
.reference {
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

.kind {
  white-space: nowrap;
}

.fold {
  width: 24px;
  height: 24px;
  margin-top: -2px;
}

.chevron {
  flex: none;
  width: 14px;
  height: 14px;
  color: var(--muted);
  transform: rotate(-90deg);
}

.chevron.open {
  transform: none;
}
</style>
