<script setup lang="ts">
/**
 * Die große Probe der Stilauswahl (agent-driven-interactions/47): der aktuelle Entwurf (vor der ersten Wahl die
 * erste Richtung als Vorschau) und, wenn ein Stand gemerkt ist, beide nebeneinander wie im Vergleich (Ticket 36):
 * unter `COMPARE_NARROW_WIDTH` untereinander. Die Unterschiede stehen als Wörter darüber, nicht nur im Bild.
 *
 * Ticket 48: Zustand (mit Daten, leer, lädt, Fehler, lange Texte) und Breite (feste Pixel aus `STYLE_WIDTHS`) lassen
 * sich getrennt wählen; „Prüfen“ misst Kontrast und Überlauf der aktuellen Probe und nennt Umfang und Grenzen. Eine
 * Änderung an Probe, Zustand oder Breite verwirft das alte Ergebnis.
 */
import { computed, ref, useId, useTemplateRef, watch } from 'vue'
import type { StyleLook } from '../../../../shared/interactions/quick/style'
import { useMessages } from '../../composables/use-i18n'
import {
  STYLE_STATES,
  STYLE_WIDTH_NAMES,
  STYLE_WIDTHS,
  styleCheckOf,
  type StyleCheck,
  type StyleState,
  type StyleWidth
} from '../../interactions/style-checks'
import { changedProperties } from '../../interactions/style-view'
import StyleCheckReport from './StyleCheckReport.vue'
import StyleSpecimen from './StyleSpecimen.vue'

const props = defineProps<{
  look: StyleLook
  label: string
  chosen: boolean
  pinned?: { look: StyleLook; label: string } | undefined
  disabled?: boolean
}>()
const emit = defineEmits<{ pin: [] }>()

const t = useMessages()
const base = useId()
const words = computed(() => t.value.interactions.style)
const checks = computed(() => t.value.interactions.styleChecks)
const state = ref<StyleState>('ready')
const width = ref<StyleWidth>('wide')
const check = ref<StyleCheck>()
const current = useTemplateRef<HTMLElement>('current')

const caption = computed(() => (props.chosen ? words.value.draft(props.label) : words.value.preview(props.label)))
const difference = computed(() => {
  if (!props.pinned) return ''
  const changed = changedProperties(props.pinned.look, props.look)
  return changed.length
    ? words.value.differs(changed.map((property) => words.value.properties[property]))
    : words.value.same
})

watch([() => ({ ...props.look }), state, width], () => (check.value = undefined), { deep: true })

function chooseState(event: Event): void {
  const raw = event.target instanceof HTMLSelectElement ? event.target.value : ''
  const next = STYLE_STATES.find((each) => each === raw)
  if (next) state.value = next
}

/** Misst die aktuelle Probe: die Probe selbst zuerst, dann jedes Element darin. */
function measure(): void {
  const specimen = current.value?.querySelector('[data-test="style-specimen"]')
  if (!specimen) return
  const measures = [specimen, ...specimen.querySelectorAll('*')].map((element) => ({
    scrollWidth: element.scrollWidth,
    clientWidth: element.clientWidth
  }))
  check.value = styleCheckOf(props.look, { state: state.value, width: width.value }, measures)
}
</script>

<template>
  <section class="style-stage" data-test="style-stage">
    <div class="bar">
      <label :for="`${base}-state`" class="name">{{ checks.state }}</label>
      <select :id="`${base}-state`" :value="state" data-test="style-state-choice" @change="chooseState">
        <option v-for="each in STYLE_STATES" :key="each" :value="each">{{ checks.states[each] }}</option>
      </select>
      <div class="segments" role="group" :aria-label="checks.width">
        <button
          v-for="each in STYLE_WIDTH_NAMES"
          :key="each"
          type="button"
          class="button quiet"
          :aria-pressed="width === each"
          :data-test="`style-width-${each}`"
          @click="width = each"
        >
          {{ checks.widths[each] }}
        </button>
      </div>
      <button type="button" class="button quiet" data-test="style-check-run" @click="measure">
        {{ check ? checks.checked : checks.check }}
      </button>
      <span v-if="pinned" class="difference" data-test="style-difference">{{ difference }}</span>
      <button
        type="button"
        class="button quiet push"
        :aria-pressed="Boolean(pinned)"
        :disabled="disabled"
        data-test="style-pin"
        @click="emit('pin')"
      >
        {{ pinned ? words.unpin : words.pin }}
      </button>
    </div>
    <StyleCheckReport v-if="check" :check="check" />
    <div class="panes" :class="{ both: pinned }">
      <figure v-if="pinned" class="pane" data-test="style-pinned">
        <figcaption dir="auto">{{ words.pinned(pinned.label) }}</figcaption>
        <div class="scroller">
          <div class="viewport" :style="{ width: `${STYLE_WIDTHS[width]}px` }" :data-width="width">
            <StyleSpecimen :look="pinned.look" :state="state" />
          </div>
        </div>
      </figure>
      <figure class="pane" data-test="style-current">
        <figcaption dir="auto">{{ caption }}</figcaption>
        <div class="scroller">
          <div ref="current" class="viewport" :style="{ width: `${STYLE_WIDTHS[width]}px` }" :data-width="width">
            <StyleSpecimen :look="look" :state="state" />
          </div>
        </div>
      </figure>
    </div>
  </section>
</template>

<style scoped>
.style-stage {
  display: grid;
  gap: 8px;
  min-width: 0;
  container-type: inline-size;
}
.bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.name {
  font-weight: 600;
}
.segments {
  display: flex;
  gap: 4px;
}
.difference {
  color: var(--muted);
}
.push {
  margin-left: auto;
}
.panes {
  display: grid;
  gap: 12px;
  min-width: 0;
}
/* Wie der Vergleich (COMPARE_NARROW_WIDTH, compare-view.ts): erst ab 560 px nebeneinander. */
@container (min-width: 560px) {
  .panes.both {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.pane {
  display: grid;
  gap: 6px;
  min-width: 0;
  margin: 0;
}
/* Die Probe hat eine feste Breite; ist die Fläche schmaler, rollt sie, statt die Probe zu stauchen. */
.scroller {
  min-width: 0;
  overflow-x: auto;
}
.viewport {
  max-width: none;
}
figcaption {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
