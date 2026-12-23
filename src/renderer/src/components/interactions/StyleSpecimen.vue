<script setup lang="ts">
/**
 * Eine Probe der Stilauswahl (agent-driven-interactions/47): dieselben lokalen Beispieldaten in einer Richtung.
 * Aufbau, Farbwelt, Schrift und Abstände sind nur Schlüssel in feste Klassen; Farben und Schriften kommen aus den
 * Variablen in `tokens.css`. Nichts aus dem Inhalt des Agenten wird hier zu CSS. Die Probe ist Bild, nicht
 * Bedienung: Sie nimmt keinen Fokus und nennt ihre Daten als Text. Ticket 48: dieselben Daten auch leer, ladend,
 * mit Fehler oder mit langen Texten, damit jede Richtung in jedem Zustand geprüft werden kann.
 */
import { computed } from 'vue'
import { STYLE_VALUES, type StyleLook } from '../../../../shared/interactions/quick/style'
import { useMessages } from '../../composables/use-i18n'
import type { StyleState } from '../../interactions/style-checks'

const props = withDefaults(defineProps<{ look: StyleLook; small?: boolean; state?: StyleState }>(), {
  state: 'ready'
})

const t = useMessages()
const sample = computed(() => t.value.interactions.style.sample)
const states = computed(() => t.value.interactions.styleChecks.sample)
/** Der Text eines Zustands ohne Zahlen; mit Daten und mit langen Texten keiner. */
const stateText = computed(() =>
  props.state === 'empty' || props.state === 'loading' || props.state === 'error'
    ? states.value[props.state]
    : undefined
)
const long = computed(() => props.state === 'long')

/** Die Zahlen der Beispieldaten: gleich in jeder Richtung. */
const ROWS = [
  ['import', 8],
  ['date', 5],
  ['keyboard', 3],
  ['export', 2]
] as const
const TOTAL = 18
const MOST = 8

const LAYOUTS = { dashboard: 'layout-dashboard', editorial: 'layout-editorial', ledger: 'layout-ledger' } as const
const PALETTES = { ink: 'palette-ink', paper: 'palette-paper', mint: 'palette-mint' } as const
/** Die Schriftklassen in der Reihenfolge von `STYLE_VALUES.typeface` (Namen ohne Schriftwörter, gestaltung.test.ts). */
const FACES = ['face-plain', 'face-book', 'face-fixed'] as const
const DENSITIES = { normal: 'density-normal', airy: 'density-airy', compact: 'density-compact' } as const

const classes = computed(() => [
  LAYOUTS[props.look.layout],
  PALETTES[props.look.palette],
  FACES[STYLE_VALUES.typeface.indexOf(props.look.typeface)],
  DENSITIES[props.look.density],
  { small: props.small }
])
</script>

<template>
  <div class="style-specimen" :class="classes" :data-state="state" data-test="style-specimen">
    <div class="head">
      <b>{{ sample.brand }}</b>
      <span>{{ sample.period }}</span>
    </div>
    <p v-if="stateText" class="state" :class="state" data-test="style-state">{{ stateText }}</p>
    <div v-else class="body">
      <div class="total">
        <b>{{ TOTAL }}</b>
        <span>{{ long ? states.longTitle : sample.total }}</span>
      </div>
      <div class="rows">
        <div v-for="[key, count] in ROWS" :key="key" class="row" :style="{ '--share': `${(count / MOST) * 100}%` }">
          <span class="name">{{ long && key === 'date' ? states.longRow : sample.rows[key] }}</span>
          <i class="bar" aria-hidden="true"></i>
          <strong>{{ count }}</strong>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.style-specimen {
  --gap: 12px;
  --pad: 16px;
  display: grid;
  gap: var(--gap);
  min-width: 0;
  padding: var(--pad);
  border-radius: var(--radius-m);
  background: var(--ground);
  color: var(--ink);
  font-family: var(--face);
  font-size: var(--text-m);
  overflow-wrap: anywhere;
}
.palette-ink {
  --ground: var(--style-ink-ground);
  --ink: var(--style-ink-text);
  --mark: var(--style-ink-accent);
}
.palette-paper {
  --ground: var(--style-paper-ground);
  --ink: var(--style-paper-text);
  --mark: var(--style-paper-accent);
}
.palette-mint {
  --ground: var(--style-mint-ground);
  --ink: var(--style-mint-text);
  --mark: var(--style-mint-accent);
}
.face-plain {
  --face: var(--reader-sans);
}
.face-book {
  --face: var(--reader-serif);
}
.face-fixed {
  --face: var(--reader-mono);
}
.density-airy {
  --gap: 20px;
  --pad: 24px;
}
.density-compact {
  --gap: 6px;
  --pad: 10px;
}
.small {
  --pad: 10px;
  --gap: 6px;
  font-size: var(--text-s);
}
.state {
  margin: 0;
  padding-block: var(--gap);
}
.state.error {
  color: var(--mark);
  font-weight: 600;
}
.head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 4px 12px;
  color: var(--mark);
}
.body {
  display: grid;
  gap: var(--gap);
  min-width: 0;
}
.total {
  display: flex;
  align-items: baseline;
  gap: 8px;
}
.total b {
  font-size: var(--text-display);
  line-height: 1;
}
.small .total b {
  font-size: var(--text-l);
}
.rows {
  display: grid;
  gap: calc(var(--gap) / 2);
  min-width: 0;
}
.row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 4px 8px;
}
.bar {
  grid-column: 1 / -1;
  grid-row: 2;
  width: var(--share);
  height: 4px;
  border-radius: var(--radius-round);
  background: var(--mark);
}
/* Dashboard: Gesamtzahl neben den Balken. */
.layout-dashboard .body {
  grid-template-columns: minmax(0, auto) minmax(0, 1fr);
  align-items: start;
}
.layout-dashboard .total {
  flex-direction: column;
}
/* Magazin: starke Überschrift, darunter ruhige Trennlinien statt Balken. */
.layout-editorial .total b {
  font-size: calc(var(--text-display) * 1.4);
}
.small.layout-editorial .total b {
  font-size: var(--text-l);
}
.layout-editorial .row {
  padding-block: 2px;
  border-bottom: 1px solid var(--mark);
}
.layout-editorial .bar {
  display: none;
}
/* Tabelle: Zeilen mit Kanten und rechtsbündigen Zahlen, ohne Balken. */
.layout-ledger .head {
  padding-bottom: calc(var(--gap) / 2);
  border-bottom: 1px solid var(--mark);
}
.layout-ledger .total {
  justify-content: space-between;
}
.layout-ledger .row {
  grid-template-columns: minmax(0, 1fr) 3ch;
  border-bottom: 1px dashed var(--mark);
}
.layout-ledger .row strong {
  text-align: right;
}
.layout-ledger .bar {
  display: none;
}
</style>
