<script setup lang="ts">
/**
 * Der Kopf einer Kostenseite (kosten/06, 07) im Muster der App: Zurück-Link, Überschrift, Metazeile
 * (Basisordner, was die Seite dazu sagt, Zeitraum, „Sessions dieses Rechners“, eigene Preise) und
 * rechts Zeitraum, „Preise konfigurieren“ (ruhig wie „Workflow konfigurieren“, nur mit `prices`),
 * die Aktionen der Seite („Ticket öffnen“, „Session öffnen“) und der CSV-Knopf. Mit Momentaufnahmen anderer
 * Rechner auch „Nur ich“ oder „Team“ (kosten/09); im Team nennt die Metazeile die Zahl der Rechner.
 */
import { useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { usePageHeading } from '../../composables/use-page-heading'
import { COST_RANGES, rangeChoice, rangeSpan, type CostRange } from '../../costs/range'
import { COST_PEOPLE, peopleChoice, type CostPeople } from '../../costs/team'
import AppIcon from '../ui/AppIcon.vue'
import CostSegmented from './CostSegmented.vue'

defineProps<{
  title: string
  back: string
  /** Der Basisordner, relativ zur Umgebung. */
  root?: string | undefined
  customPrices: boolean
  /** Die Beschriftung des CSV-Knopfs; ohne gibt es keinen. */
  csv?: string | undefined
  prices: boolean
  exporting: boolean
  /** Die Wahl „Nur ich“ oder „Team“ zeigen. */
  teamSwitch?: boolean
  /** Im Team die Zahl der Rechner, sonst 0. */
  machines?: number
}>()
const range = defineModel<CostRange>('range', { required: true })
const people = defineModel<CostPeople>('people', { default: 'me' })
const emit = defineEmits<{ back: []; prices: []; csv: [] }>()
defineSlots<{ title?(): unknown; meta?(): unknown; actions?(): unknown }>()
const t = useMessages()
const heading = useTemplateRef<HTMLHeadingElement>('heading')

// Die Seite lädt erst beim Öffnen: Ist die Überschrift da, meldet sie sich; den Fokus setzt `MainPages.vue`.
usePageHeading(heading)
</script>

<template>
  <header>
    <button type="button" class="button quiet back back-link" @click="emit('back')">
      <AppIcon name="back" /> {{ back }}
    </button>
    <div class="title-row">
      <div class="heading">
        <h1 ref="heading" tabindex="-1" class="page-title">
          <slot name="title">{{ title }}</slot>
        </h1>
        <p class="meta">
          <template v-if="root !== undefined">
            <code class="root">{{ root }}/</code>
            <span aria-hidden="true">·</span>
          </template>
          <slot name="meta" />
          <span>{{ rangeSpan(range) }}</span>
          <span aria-hidden="true">·</span>
          <span>{{ machines ? t.costs.meta.team(machines) : t.costs.meta.thisMachine }}</span>
          <template v-if="customPrices">
            <span aria-hidden="true">·</span>
            <span>{{ t.costs.meta.customPrices }}</span>
          </template>
        </p>
      </div>
      <div class="actions">
        <CostSegmented
          v-if="teamSwitch"
          v-model="people"
          class="cost-people"
          data-cost-people
          :choices="COST_PEOPLE"
          :choice-label="peopleChoice"
          :label="t.costs.people.label"
        />
        <CostSegmented
          v-model="range"
          class="cost-range"
          :choices="COST_RANGES"
          :choice-label="rangeChoice"
          :label="t.costs.range.label"
        />
        <button v-if="prices" type="button" class="button quiet" data-cost-prices @click="emit('prices')">
          <AppIcon name="settings" /> {{ t.costs.actions.prices }}
        </button>
        <slot name="actions" />
        <button
          v-if="csv"
          type="button"
          class="button"
          data-cost-csv
          :aria-disabled="exporting || undefined"
          @click="exporting || emit('csv')"
        >
          <AppIcon name="save" /> {{ csv }}
        </button>
      </div>
    </div>
  </header>
</template>

<style scoped src="../workflow/feature-list-heading.css"></style>

<style scoped>
.root {
  font-family: var(--mono);
}

.actions {
  align-items: center;
}
</style>
