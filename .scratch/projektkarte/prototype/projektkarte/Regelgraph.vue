<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { builtin, evaluate, probes, type Probe, type Rule } from './graph'
import type { StudioTexts } from './studio-texte'
import { source } from './studio-modell'

const props = defineProps<{ t: StudioTexts; runnerUp: number }>()
const g = props.t.graph
import { copyRule as copy } from './ecs'
const editing = ref(false)
const previous = ref<Rule>()
const rule = computed(() => (editing.value && copy.value) || builtin)
const probe = ref<Probe>({ top: 95, second: props.runnerUp, keyed: true })
watch(
  () => props.runnerUp,
  (second) => {
    probe.value = { top: 95, second, keyed: true }
  }
)
const selected = ref<'input' | 'limits' | 'match' | 'hit' | 'miss'>('limits')
const original = computed(() => evaluate(probe.value))
const variant = computed(() => evaluate(probe.value, copy.value))
const result = computed(() => (editing.value ? variant.value : original.value))
const gap = computed(() => probe.value.top - probe.value.second)
const hit = computed(() => probe.value.keyed && probe.value.top >= rule.value.auto && gap.value >= rule.value.gap)
const fields = ['gap', 'auto', 'suggest'] as const
const labels = { gap: g.threshold, auto: g.auto, suggest: g.suggest }
const results = computed(() =>
  probes.map((input) => ({
    input,
    before: evaluate(input),
    after: evaluate(input, copy.value)
  }))
)
const dirty = computed(() => fields.some((key) => rule.value[key] !== builtin[key]) || rule.value.confirm)
const activeTitle = computed(
  () =>
    ({
      limits: g.rule,
      input: g.example,
      match: g.title,
      hit: g.safe,
      miss: g.other
    })[selected.value]
)

function createCopy() {
  copy.value = { ...builtin }
  editing.value = true
  selected.value = 'limits'
}
function reset() {
  if (!copy.value) return
  previous.value = { ...copy.value }
  copy.value = { ...builtin }
}
function change(key: (typeof fields)[number], event: Event) {
  if (!editing.value || !copy.value || !(event.target instanceof HTMLInputElement)) return
  copy.value[key] = event.target.valueAsNumber
  previous.value = undefined
}
function setProbe(input: Probe) {
  probe.value = { ...input }
  selected.value = 'input'
}
</script>

<template>
  <div class="editor">
    <div class="bar">
      <h2>{{ g.title }}</h2>
      <a :href="source + 'src/shared/studio/reanchor.ts#L284'" target="_blank" rel="noopener">decide ↗</a>
      <span class="space">{{ g.preview }}</span>
      <div v-if="copy" class="segmented" role="group" :aria-label="g.title">
        <button :aria-pressed="!editing" @click="editing = false">{{ g.original }}</button>
        <button :aria-pressed="editing" @click="editing = true">{{ g.draft }}</button>
      </div>
      <button v-else class="button primary" @click="createCopy">{{ g.copy }}</button>
    </div>
    <div class="board">
      <div class="canvas" role="group" :aria-label="g.graphLabel">
        <div class="nodes">
          <svg viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true">
            <path d="M280 75 C330 75 310 132 360 132 M280 225 C330 225 310 168 360 168" />
            <path :class="{ quiet: !hit }" d="M640 132 C690 132 670 75 720 75" />
            <path :class="{ quiet: hit }" d="M640 168 C690 168 670 225 720 225" />
            <path d="M351 127 L359 132 351 137 M351 163 L359 168 351 173" />
            <path :class="{ quiet: !hit }" d="M711 70 L719 75 711 80" />
            <path :class="{ quiet: hit }" d="M711 220 L719 225 711 230" />
          </svg>
          <button class="node input" :aria-pressed="selected === 'input'" @click="selected = 'input'">
            <span>{{ t.entity }}</span><strong>{{ g.name }}</strong>
            <code>{{ probe.top }} / {{ probe.second }}</code>
          </button>
          <button class="node limits" :aria-pressed="selected === 'limits'" @click="selected = 'limits'">
            <span>{{ t.component }}</span><strong>{{ g.rule }}</strong>
            <span>{{ g.gap }} ≥ {{ rule.gap }}</span>
          </button>
          <button class="node match" :aria-pressed="selected === 'match'" @click="selected = 'match'">
            <span>{{ t.system }}</span><strong>{{ g.title }}</strong>
            <span>{{ g.gap }} {{ gap }}</span>
          </button>
          <button class="node hit" :class="{ live: hit }" :aria-pressed="selected === 'hit'" @click="selected = 'hit'">
            <span>{{ g.safe }}</span><strong>{{ rule.confirm ? t.words.suggested : t.words.attached }}</strong>
            <span>{{ hit ? g.active : g.inactive }}</span>
          </button>
          <button
            class="node miss"
            :class="{ live: !hit }"
            :aria-pressed="selected === 'miss'"
            @click="selected = 'miss'"
          >
            <span>{{ g.other }}</span><strong>{{ hit ? t.pending : t.words[result] }}</strong>
            <span>{{ hit ? g.inactive : g.active }}</span>
          </button>
        </div>
      </div>
      <aside>
        <div class="bar">
          <h3>{{ activeTitle }}</h3>
          <template v-if="editing && selected !== 'input'">
            <button
              v-if="previous"
              class="text-button"
              @click="
                copy = previous;
                previous = undefined
              "
            >
              {{ g.undo }}
            </button>
            <button v-else class="text-button" :disabled="!dirty" @click="reset">{{ g.reset }}</button>
          </template>
        </div>
        <template v-if="selected === 'input'">
          <label
            >{{ g.best }} <b>{{ probe.top }}</b>
            <input
              v-model.number="probe.top"
              type="range"
              min="1"
              max="100"
              @input="probe.second = Math.min(probe.second, Number(($event.target as HTMLInputElement).value))"
            />
          </label>
          <label
            >{{ t.next }} <b>{{ probe.second }}</b>
            <input v-model.number="probe.second" type="range" min="0" :max="probe.top" />
          </label>
          <label><input v-model="probe.keyed" type="checkbox" /> {{ g.key }}</label>
        </template>
        <template v-else>
          <span v-if="!editing">{{ g.originalOnly }}</span>
          <template v-if="selected === 'limits'">
            <label v-for="key in fields" :key="key">
              {{ labels[key] }} <b><s v-if="rule[key] !== builtin[key]">{{ builtin[key] }}</s> {{ rule[key] }}</b>
              <input
                :value="rule[key]"
                type="range"
                :disabled="!editing"
                :min="key === 'auto' ? rule.suggest : 1"
                :max="key === 'suggest' ? rule.auto : 100"
                @input="change(key, $event)"
              />
            </label>
          </template>
          <div v-else class="conditions">
            <p v-if="selected === 'miss'">{{ !hit ? g[result] : t.descriptions[1] }}</p>
            <template v-else>
              <span>{{ g.key }} <b>{{ probe.keyed ? g.yes : g.no }}</b></span>
              <span
                >{{ g.points }} <b>{{ probe.top }} {{ probe.top >= rule.auto ? '≥' : '<' }} {{ rule.auto }}</b></span
              >
              <span>{{ g.gap }} <b>{{ gap }} {{ gap >= rule.gap ? '≥' : '<' }} {{ rule.gap }}</b></span>
            </template>
            <button class="button" @click="selected = 'limits'">{{ g.rule }} →</button>
          </div>
          <label v-if="selected !== 'miss'">
            <input
              type="checkbox"
              :checked="rule.confirm"
              :disabled="!editing"
              @change="
                copy && (copy.confirm = !copy.confirm);
                previous = undefined
              "
            />
            {{ g.confirm }}
          </label>
        </template>
      </aside>
    </div>
    <div class="bar">
      <h2>{{ g.compare }}</h2>
      <span v-if="copy">{{ original === variant ? g.equal : g.delta }}</span>
      <button class="button" @click="selected = 'input'">{{ g.example }} · {{ probe.top }} / {{ probe.second }}</button>
    </div>
    <div class="comparison" aria-live="polite">
      <div v-for="kind in copy ? (['original', 'draft'] as const) : (['original'] as const)" :key="kind">
        <span>{{ g[kind] }}</span>
        <strong>{{ t.words[kind === 'original' ? original : variant] }}</strong>
        <span>{{ (kind === 'original' ? original : variant) === 'attached' ? t.visible : t.absent }}</span>
      </div>
    </div>
    <details>
      <summary>
        {{ g.tests }} · {{ results.filter((row) => row.before !== row.after).length }}/{{ results.length }}
        {{ g.changed }}
      </summary>
      <button
        v-for="row in results"
        :key="row.input.top + '-' + row.input.second"
        class="probe"
        @click="setProbe(row.input)"
      >
        <code>{{ row.input.top }} / {{ row.input.second }}</code>
        <span>{{ g.key }} · {{ row.input.keyed ? g.yes : g.no }}</span>
        <span>{{ t.words[row.before] }} → {{ t.words[row.after] }}</span>
      </button>
    </details>
  </div>
</template>

<style scoped>
.editor {
  font-variant-numeric: tabular-nums;
}
.bar {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin: 18px 0 12px;
}
.space {
  margin-inline-start: auto;
}
.bar span,
.node span,
aside > span,
.comparison span,
s {
  color: var(--muted);
}
h2,
h3 {
  font-size: var(--text-l);
  margin: 0;
}
a {
  color: var(--text);
  text-decoration: underline;
}
.board {
  border: 1px solid var(--line);
  border-radius: 7px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 302px;
  overflow: hidden;
}
.canvas {
  display: grid;
  align-items: center;
  background: radial-gradient(var(--line) 0.8px, transparent 1px) 0 0/18px 18px;
  overflow: auto;
  padding: 16px;
}
.nodes {
  position: relative;
  height: 300px;
  min-width: 500px;
  display: grid;
  grid-template-columns: 28% 28% 28%;
  justify-content: space-between;
  grid-template-rows: 1fr 1fr;
  align-items: center;
}
svg {
  position: absolute;
  width: 100%;
  height: 100%;
  pointer-events: none;
  inset: 0;
}
path {
  fill: none;
  stroke: var(--muted);
  stroke-width: 1.6;
  vector-effect: non-scaling-stroke;
}
path.quiet {
  stroke: var(--line-strong);
  stroke-dasharray: 4 4;
}
.node,
.probe {
  color: var(--text);
  font: inherit;
  text-align: start;
  cursor: pointer;
}
.node {
  position: relative;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: 7px;
  display: grid;
  gap: 6px;
  padding: 14px 12px;
  overflow-wrap: anywhere;
}
.node:hover,
.probe:hover {
  background: var(--hover);
}
.node[aria-pressed='true'] {
  background: var(--selected);
  border-color: var(--muted);
}
.node.live span:last-child {
  color: var(--text);
  font-weight: 600;
}
.node.live span:last-child:before {
  content: '●';
  margin-inline-end: 6px;
}
.input {
  grid-area: 1/1;
}
.limits {
  grid-area: 2/1;
}
.match {
  grid-area: 1/2/3/3;
}
.hit {
  grid-area: 1/3;
}
.miss {
  grid-area: 2/3;
}
aside {
  background: var(--surface);
  padding: 16px;
  border-inline-start: 1px solid var(--line);
}
aside .bar {
  margin-top: 0;
  justify-content: space-between;
}
label {
  display: block;
  margin-top: 12px;
}
b {
  float: right;
}
input[type='range'] {
  display: block;
  width: 100%;
  margin: 6px 0;
}
input:not(:disabled),
summary {
  cursor: pointer;
}
.conditions {
  display: grid;
  gap: 12px;
  margin: 12px 0;
}
.comparison {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(345px, 100%), 1fr));
  border-block: 1px solid var(--line);
}
.comparison div {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px;
  flex-wrap: wrap;
}
.comparison div + div {
  background: var(--selected);
}
summary {
  padding-block: 16px;
}
.probe {
  background: none;
  border: none;
  border-top: 1px solid var(--line);
  display: grid;
  grid-template-columns: 1fr 1.5fr 2fr;
  gap: 8px;
  width: 100%;
  padding: 10px;
}
@media (max-width: 930px) {
  .board {
    grid-template-columns: minmax(0, 1fr);
  }
  aside {
    border-inline-start: none;
    border-top: 1px solid var(--line);
  }
  .nodes {
    height: 250px;
  }
  .canvas {
    padding: 10px;
  }
  .node {
    padding: 10px 8px;
  }
}
</style>
