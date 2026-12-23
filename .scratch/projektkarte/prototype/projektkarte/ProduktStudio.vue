<script setup lang="ts">
import { computed, onActivated, ref } from 'vue'
import Regelgraph from './Regelgraph.vue'
import { scenarios, simulate, source, steps, type Scenario } from './studio-modell'
import { pages, type StudioPage, type StudioTexts } from './studio-texte'

const props = defineProps<{ start: StudioPage; t: StudioTexts }>()
const emit = defineEmits<{ back: []; systems:[] }>()
const page = ref(props.start)
const back = ref<HTMLButtonElement>()
const position = ref<0 | 1 | 2>(1)
const step = computed(() => steps[position.value])
const scenario = ref<Scenario>('unique')
const score = ref(64)
const example = computed(() => simulate(scenario.value, score.value))
const values = computed(() => [
  example.value.scores,
  props.t.words[example.value.matched ?? 'missing'],
  example.value.marker ? props.t.visible : props.t.absent
])
const sharedTest = 'tests/unit/shared/studio/reanchor.test.ts'
const displayTest = 'tests/unit/renderer/src/studio/anchoring.node.test.ts'
const caseLine = { unique: 102, similar: 102, confirmed: 125, collision: 179, hidden: 209 }
const caseRule = { unique: 284, similar: 284, confirmed: 317, collision: 332, hidden: 298 }
function choose(key: Scenario) {
  scenario.value = key
  score.value = key === 'similar' ? 66 : 64
}
onActivated(() => back.value?.focus())
</script>

<template>
  <main class="model" @keydown.esc.prevent="emit('back')">
    <nav>
      <button ref="back" class="button" @click="emit('back')">← {{ t.map }}</button>
      <span>Minimap　/　Design-Studio　/　{{ t.ticket }}</span>
      <button class="button" @click="emit('systems')">{{t.systems}}</button>
      <code>30fb9f4</code>
    </nav>
    <div class="workspace">
      <div class="heading">
        <h1 class="page-title">{{ t.title }}</h1>
        <div class="segmented" role="group" aria-label="Studio">
          <button v-for="key in pages" :key="key" :aria-pressed="page === key" @click="page = key">
            {{ t.views[key] }}
          </button>
        </div>
      </div>
      <Regelgraph v-show="page === 'graph'" :t="t" :runner-up="score" />
      <div v-show="page !== 'graph'" class="layout">
        <aside>
          <h2>{{ t.example }}</h2>
          <div class="examples">
            <button v-for="key in scenarios" :key="key" :aria-pressed="key === scenario" @click="choose(key)">
              {{ t.cases[key] }}
            </button>
          </div>
          <footer>
            <span>{{ t.result }}</span>
            <strong aria-live="polite">{{ t.words[example.word] }}</strong>
            <span>{{ values[2] }}</span>
          </footer>
        </aside>
        <section>
          <div class="flow" role="group" :aria-label="t.functions">
            <template v-for="i in [0, 1, 2] as const" :key="i">
              <span v-if="i" aria-hidden="true">→</span>
              <button :aria-pressed="position === i" @click="position = i">
                <strong>{{ t.actions[i] }}</strong>
                <span>{{ values[i] }}</span>
              </button>
            </template>
          </div>
          <div class="heading">
            <h2>{{ t.actions[position] }}</h2>
            <a :href="source + step.file + '#L' + step.line" target="_blank" rel="noopener">{{ step.name }} ↗</a>
          </div>
          <p>{{ t.descriptions[position] }}</p>
          <div v-if="page === 'funktion'">
            <div v-if="scenario === 'unique' || scenario === 'similar'" class="experiment">
              <div class="heading">
                <label for="score">{{ t.next }} <b>{{ score }}</b></label
                ><span>{{ t.fixture }}</span>
              </div>
              <input
                id="score"
                v-model.number="score"
                type="range"
                min="45"
                max="95"
                @input="scenario = Number(($event.target as HTMLInputElement).value) > 65 ? 'similar' : 'unique'"
              />
              <div class="heading">
                <span>{{ t.gap }} <b>{{ 95 - score }}</b></span
                ><span>{{ t.threshold }} 30</span>
              </div>
            </div>
            <p v-else class="experiment">{{ t.reason[scenario] }}</p>
            <div class="heading">
              <a :href="source + 'src/shared/studio/reanchor.ts#L' + caseRule[scenario]" target="_blank" rel="noopener"
                >{{ t.source }} ↗</a
              >
              <button class="button" @click="page = 'ecs'">{{ t.views.ecs }} →</button>
            </div>
          </div>
          <div v-else-if="page === 'ecs'">
            <h3>{{ t.draft }}</h3>
            <dl>
              <div>
                <dt>{{ t.entity }}</dt>
                <dd>
                  <details>
                    <summary>{{ t.entities[position] }}</summary>
                    {{ t.identities[position] }}
                  </details>
                </dd>
              </div>
              <div>
                <dt>{{ t.component }}</dt>
                <dd>
                  <details>
                    <summary>{{ t.fields[position] }}</summary>
                    {{ t.samples }}
                    <pre>{{ JSON.stringify(example.fields[position], null, 2) }}</pre>
                  </details>
                </dd>
              </div>
              <div>
                <dt>{{ t.system }}</dt>
                <dd>
                  <details open>
                    <summary>{{ step.name }}</summary>
                    {{ t.input }} · <code>{{ step.input }}</code><br />
                    {{ t.output }} · <code>{{ step.output }}</code>
                  </details>
                </dd>
              </div>
            </dl>
            <button v-if="position === 1" class="button primary" @click="page = 'graph'">{{ t.views.graph }} →</button>
            <button class="button" @click="page = 'nachweise'">{{ t.views.nachweise }} →</button>
          </div>
          <div v-else>
            <h3>{{ t.evidence }} · 21.12.2026</h3>
            <dl>
              <div>
                <dt>{{ t.check }}</dt>
                <dd>
                  {{ t.proofs[position] }}<br />
                  <a
                    :href="source + (position === 2 ? displayTest : sharedTest) + '#L' + step.test"
                    target="_blank"
                    rel="noopener"
                  >
                    {{ position === 2 ? 'anchoring.node.test.ts · 5/5' : 'reanchor.test.ts · 21/21' }} ↗
                  </a>
                </dd>
              </div>
              <div>
                <dt>{{ t.testCase }}</dt>
                <dd>
                  <a :href="source + sharedTest + '#L' + caseLine[scenario]" target="_blank" rel="noopener"
                    >{{ t.cases[scenario] }} ↗</a
                  >
                </dd>
              </div>
              <div>
                <dt class="status-needs-you"><span class="status-dot" /> {{ t.pending }}</dt>
                <dd>{{ t.manual }}</dd>
              </div>
            </dl>
            <button class="button" @click="page = 'funktion'">{{ t.views.funktion }} →</button>
          </div>
        </section>
      </div>
    </div>
  </main>
</template>

<style scoped>
.model {
  height: 100vh;
  overflow: auto;
  background: var(--base);
  padding: 24px var(--page-inline) 70px;
}
.workspace {
  max-width: 1180px;
  margin: auto;
}
nav,
.heading,
.flow {
  display: flex;
  align-items: center;
  gap: 12px;
}
nav {
  padding-bottom: 18px;
  border-bottom: 1px solid var(--line);
  color: var(--muted);
  flex-wrap: wrap;
}
nav code {
  margin-inline-start: auto;
}
.heading {
  justify-content: space-between;
  flex-wrap: wrap;
  margin: 24px 0;
}
h1,
h2,
h3,
p,
dd,
dl {
  margin: 0;
}
h2 {
  font-size: var(--text-l);
}
h3,
aside h2,
dt,
footer span,
.flow span {
  font-size: var(--text-m);
  color: var(--muted);
  font-weight: 400;
}
.layout {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  gap: 30px;
}
aside {
  border-inline-end: 1px solid var(--line);
  padding-inline-end: 20px;
}
.examples,
footer,
.flow button {
  display: grid;
  gap: 6px;
}
.examples {
  margin: 12px 0 24px;
}
.examples button,
.flow button {
  background: transparent;
  color: var(--text);
  text-align: left;
  padding: 10px;
  border: 1px solid transparent;
  border-radius: 7px;
  cursor: pointer;
  font: inherit;
}
.flow button {
  flex: 1;
  background: var(--surface);
  border-color: var(--line);
  align-self: stretch;
  padding: 14px;
}
button:hover:not(.button) {
  background: var(--hover);
}
.examples button[aria-pressed='true'],
.flow button[aria-pressed='true'] {
  background: var(--selected);
  border-color: var(--muted);
}
footer {
  border-top: 1px solid var(--line);
  padding: 18px 10px;
}
footer strong {
  font-size: var(--text-l);
}
section {
  min-width: 0;
}
p,
dl {
  line-height: 1.55;
  max-width: 72ch;
  margin-bottom: 24px;
}
section .heading {
  margin: 26px 0 12px;
}
.experiment {
  background: var(--surface);
  padding: 18px;
  border-radius: 7px;
  max-width: none;
}
.experiment .heading {
  margin: 4px 0 0;
  color: var(--muted);
}
input {
  width: 100%;
  margin: 16px 0 6px;
  cursor: pointer;
}
a {
  color: var(--text);
  text-decoration: underline;
  text-underline-offset: 3px;
}
dl {
  max-width: none;
  margin-top: 8px;
}
dl div {
  display: grid;
  grid-template-columns: 150px 1fr;
  border-top: 1px solid var(--line);
  padding: 10px 0;
}
dd {
  overflow-wrap: anywhere;
  min-width: 0;
}
summary {
  cursor: pointer;
  color: var(--text);
  font-weight: 600;
}
details[open] summary {
  margin-bottom: 6px;
}
pre {
  white-space: pre-wrap;
  background: var(--surface);
  padding: 10px;
  margin: 6px 0;
}
@media (max-width: 980px) {
  .layout {
    display: block;
  }
  aside {
    border: 0;
    padding: 0;
  }
  .examples {
    display: flex;
    flex-wrap: wrap;
    gap: 2px;
    margin: 6px 0;
  }
  footer {
    display: flex;
    gap: 14px;
    margin-bottom: 14px;
    padding: 12px 0;
    align-items: center;
  }
  .flow {
    gap: 4px;
  }
  .flow button {
    padding: 9px;
  }
}
@media (max-width: 570px) {
  .flow {
    display: grid;
  }
  .flow button {
    grid-template-columns: 1fr auto;
  }
  .flow > span {
    display: none;
  }
  dl div {
    grid-template-columns: 1fr;
  }
  footer {
    flex-wrap: wrap;
  }
}
</style>
