<script setup lang="ts">
/**
 * Der Baustein `style` im App-Rahmen (agent-driven-interactions/47, Q89, E9): Stilrichtungen an denselben lokalen
 * Beispieldaten vergleichen, eine Grundrichtung wählen und Aufbau, Farbwelt, Schrift und Abstände unabhängig
 * anpassen. Jede Änderung ersetzt den ganzen lokalen Entwurf im Hauptprozess (`select` mit `values`); sie sendet
 * nie. Gesendet wird über die Aktionen des Rahmens, dessen Vorschau Eigenschaften, Fixierungen und den Kommentar
 * mit Bezug zeigt. Eigene Entwürfe je Richtung und der gemerkte Stand bleiben in der Oberfläche (`style-memory`).
 *
 * Ticket 48: Zustände, Breiten und Prüfung in der Probe, Abweichungen von der Grundrichtung mit betroffenen
 * Flächen, bisherige Stände mit Wiederherstellung als neuer Stand und die Designregeln mit ihrer Übergabe.
 */
import { computed } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import type { StyleProperty } from '../../../../shared/interactions/quick/style'
import { useInteractionsStore } from '../../stores/interactions'
import { useStyleMemoryStore } from '../../stores/style-memory'
import {
  draftOf,
  nextVariant,
  propertyValue,
  resetDirection,
  shownLook,
  switchDirection,
  targetOf,
  toggledLock,
  togglePin,
  valuesOf,
  withProperty,
  type StyleDraft,
  type StyleMemory
} from '../../interactions/style-view'
import { restoreRound, withVariantRound } from '../../interactions/style-rounds'
import StyleControls from './StyleControls.vue'
import StyleDirections from './StyleDirections.vue'
import StyleHistory from './StyleHistory.vue'
import StyleNote from './StyleNote.vue'
import StyleRules from './StyleRules.vue'
import StyleStage from './StyleStage.vue'

/** `locked`: Eine Aktion läuft oder ein anderes Fenster zeigt die Frage. */
const props = defineProps<{ item: FrameItem; locked?: boolean }>()

const store = useInteractionsStore()
const memories = useStyleMemoryStore()

const frame = computed(() => props.item.style)
const draft = computed(() => frame.value && draftOf(frame.value, props.item.values))
const shown = computed(() => frame.value && shownLook(frame.value, draft.value))
const memory = computed(() => memories.memoryOf(props.item.interactionId, props.item.version, frame.value))
const disabled = computed(() => props.locked || props.item.state !== 'pending')

const labelOf = (directionId: string) =>
  frame.value?.directions.find((direction) => direction.id === directionId)?.label ?? directionId
const pinned = computed(() => {
  const pin = memory.value.pinned
  return pin && { look: pin, label: labelOf(pin.directionId) }
})

/** Merkt die Ansicht und ersetzt den lokalen Entwurf im Hauptprozess. */
function apply(next: StyleDraft, nextMemory: StyleMemory): void {
  memories.keep(props.item.interactionId, props.item.version, nextMemory)
  void store.select(props.item, { values: valuesOf(next) })
}

/** Der Entwurf, an dem eine Änderung ansetzt: der gewählte, sonst die gezeigte Richtung als Ausgang. */
function started(): { draft: StyleDraft; memory: StyleMemory } | undefined {
  if (draft.value) return { draft: draft.value, memory: memory.value }
  return frame.value && shown.value && switchDirection(frame.value, undefined, memory.value, shown.value.directionId)
}

function change(edit: (base: StyleDraft) => StyleDraft | undefined): void {
  const base = started()
  const next = base && edit(base.draft)
  if (base && next) apply(next, base.memory)
}

function choose(directionId: string): void {
  const next = frame.value && switchDirection(frame.value, draft.value, memory.value, directionId)
  if (next) apply(next.draft, next.memory)
}

function setProperty(property: StyleProperty, raw: string): void {
  const value = propertyValue(property, raw)
  if (value !== undefined) change((base) => withProperty(base, property, value))
}

function reset(): void {
  const base = started()
  if (!base || !frame.value) return
  const next = resetDirection(frame.value, base.draft, base.memory)
  apply(next.draft, next.memory)
}

function pin(): void {
  if (shown.value) memories.keep(props.item.interactionId, props.item.version, togglePin(memory.value, shown.value))
}

/** Eine weitere Variante: nur eine freie Eigenschaft ändert sich; Ausgang und Variante werden Stände. */
function variant(): void {
  const base = started()
  const next = base && nextVariant(base.draft)
  if (base && next) apply(next, withVariantRound(base.memory, base.draft, next))
}

/** Stellt einen früheren Stand als neuen Stand her. */
function restore(n: number): void {
  const base = started()
  const next = base && restoreRound(base.memory, base.draft, n)
  if (next) apply(next.draft, next.memory)
}

const baseDirection = computed(() =>
  frame.value?.directions.find((direction) => direction.id === shown.value?.directionId)
)

function setTarget(raw: string): void {
  const target = targetOf(raw)
  if (target) change((base) => ({ ...base, target }))
}
</script>

<template>
  <div v-if="frame && shown" class="quick-style" data-test="block-style">
    <StyleDirections
      :directions="frame.directions"
      :chosen-id="draft?.directionId"
      :disabled="disabled"
      @choose="choose"
    />
    <StyleStage
      :look="shown"
      :label="labelOf(shown.directionId)"
      :chosen="Boolean(draft)"
      :pinned="pinned"
      :disabled="disabled"
      @pin="pin"
    />
    <StyleControls
      :look="shown"
      :locked="draft?.locked ?? []"
      :disabled="disabled"
      @property="setProperty"
      @lock="(property) => change((base) => toggledLock(base, property))"
      @variant="variant"
      @reset="reset"
    />
    <StyleHistory
      :base="baseDirection"
      :look="shown"
      :rounds="memory.rounds ?? []"
      :directions="frame.directions"
      :disabled="disabled"
      @restore="restore"
    />
    <StyleNote
      :target="draft?.target ?? 'page'"
      :comment="draft?.comment ?? ''"
      :disabled="disabled"
      @target="setTarget"
      @comment="(comment) => change((base) => ({ ...base, comment }))"
    />
    <StyleRules :item="item" />
  </div>
</template>

<style scoped>
.quick-style {
  display: grid;
  gap: 16px;
  min-width: 0;
  container-type: inline-size;
}
</style>
