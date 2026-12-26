<script setup lang="ts">
/**
 * Ein Deliverable als Tab (M17–M22, M6a): Zustand als Wort, Zweck, Schritte mit Halt, Abnahmekriterien,
 * Artefakte mit „Grundlage geändert“ und „Neuere Fassung“, Umsetzungstickets. Höchstens ein Primärknopf,
 * je nach Zustand: Arbeit starten, Weiter, Abnehmen oder Umsetzung ableiten.
 */
import { computed } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import { sessionStatusWord, statusClass } from '@src/renderer/src/sessions/status'
import { method, useModel } from './model'
import { t } from './texte'

const props = defineProps<{ id: string }>()
const model = useModel()
const d = computed(() => model.deliverable(props.id))
const x = computed(() => (d.value ? method(d.value.method) : undefined))
const waiting = computed(() => d.value?.steps.find((step) => step.state === 'waiting'))

function acceptedHash(artifact: string): string | undefined {
  return d.value?.accepted?.find((a) => a.artifact === artifact)?.hash
}
</script>

<template>
  <article v-if="d && x" class="deliverable">
    <header class="head">
      <div class="title-block">
        <p class="ref">{{ d.id }} · {{ x.name }} · {{ t.kind[x.kind] }}</p>
        <h1>{{ d.title }}</h1>
        <p class="state">
          <span class="word" :class="{ attention: d.state === 'review' || waiting }">{{ t.state[d.state] }}</span>
          <span v-if="model.newer(d)" class="word attention">{{ t.page.newer }}</span>
        </p>
      </div>
      <div class="actions">
        <template v-if="d.state === 'described'">
          <button type="button" class="button" @click="model.state.dialog = { kind: 'assign', deliverable: d.id }">{{ t.page.assign }}</button>
          <button type="button" class="button primary" @click="model.state.dialog = { kind: 'session', deliverable: d.id }">{{ t.page.start }}</button>
        </template>
        <template v-else-if="d.state === 'working'">
          <button type="button" class="button small sim" @click="model.finish(d.id)">{{ t.page.finish }}</button>
          <button v-if="waiting" type="button" class="button primary" @click="model.proceed(d.id)">{{ t.page.proceed }}</button>
        </template>
        <template v-else-if="d.state === 'review'">
          <button type="button" class="button primary" @click="model.accept(d.id)">{{ t.page.accept }}</button>
        </template>
        <template v-else-if="d.state === 'accepted'">
          <button type="button" class="button" @click="model.reopen(d.id)">{{ t.page.reopen }}</button>
          <button type="button" class="button primary" @click="model.state.dialog = { kind: 'derive', deliverable: d.id }">{{ t.page.derive }}</button>
        </template>
      </div>
    </header>

    <dl class="facts">
      <dt>{{ t.page.purpose }}</dt>
      <dd>{{ d.purpose }}</dd>
      <dt>{{ t.page.session }}</dt>
      <dd :class="statusClass(d.session?.status)">
        <template v-if="d.session"><span class="status-dot" aria-hidden="true"></span>{{ d.session.title }} · {{ sessionStatusWord(d.session.status) }}</template>
        <template v-else>{{ t.page.noSession }}</template>
      </dd>
      <template v-if="d.agent">
        <dt>{{ t.page.agent }}</dt>
        <dd>{{ d.agent }}</dd>
      </template>
    </dl>

    <section>
      <h2>{{ t.page.steps }}</h2>
      <ol class="steps">
        <li v-for="step in d.steps" :key="step.name" :class="step.state">
          <span class="step-name">{{ step.name }}</span>
          <small v-if="step.halt" class="halt">{{ t.halt }}</small>
          <span class="step-word">{{ t.step[step.state] }}</span>
        </li>
      </ol>
    </section>

    <section>
      <h2>{{ t.page.criteria }}</h2>
      <ul class="criteria">
        <li v-for="c in d.criteria" :key="c.text">
          <AppIcon :name="c.done ? 'check' : 'minus'" />
          <span>{{ c.text }}</span>
        </li>
      </ul>
    </section>

    <section>
      <h2>{{ t.page.artifacts }}</h2>
      <p v-if="d.artifacts.length === 0" class="muted">{{ t.page.noArtifacts }}</p>
      <ul class="artifacts">
        <li v-for="a in d.artifacts.map((id) => model.artifact(id)).filter((a) => !!a)" :key="a!.id">
          <span class="a-name">{{ a!.name }}</span>
          <span class="muted">{{ t.kind[a!.kind] }}</span>
          <code class="path truncate">{{ a!.path }}</code>
          <span v-if="a!.basedOn.some((b) => b.changed)" class="word attention">{{ t.page.basisChanged }}</span>
          <span class="a-actions">
            <button type="button" class="button small" @click="model.open(`a:${a!.id}`)">{{ t.page.open }}</button>
            <template v-if="acceptedHash(a!.id)">
              <button type="button" class="button small" @click="model.open(`v:${a!.id}`)">{{ t.page.acceptedVersion }}</button>
              <button v-if="model.newer(d)" type="button" class="button small" @click="model.write('studio.compare', { artifact: a!.id })">
                {{ t.page.compare }}
              </button>
            </template>
          </span>
        </li>
      </ul>
    </section>

    <section v-if="d.derived?.length">
      <h2>{{ t.page.derived }}</h2>
      <ul class="derived">
        <li v-for="ticket in d.derived" :key="ticket">
          <button type="button" class="link" @click="model.open(`t:${ticket}`)">{{ ticket }}</button>
          <span class="muted">{{ t.ticket.basis }}: {{ d.id }}</span>
        </li>
      </ul>
    </section>
  </article>
</template>

<style scoped>
.deliverable {
  display: grid;
  align-content: start;
  gap: 20px;
  max-width: 860px;
  padding: 20px 24px 40px;
  overflow: auto;
}

.head {
  display: flex;
  gap: 16px;
  align-items: flex-start;
  justify-content: space-between;
}

.title-block {
  min-width: 0;
}

.ref {
  margin: 0;
  color: var(--muted);
  font-family: var(--mono);
  font-size: var(--text-s);
}

h1 {
  margin: 2px 0 4px;
  font-size: var(--text-l);
  overflow-wrap: anywhere;
}

h2 {
  margin: 0 0 6px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.state {
  display: flex;
  gap: 10px;
  margin: 0;
}

.word {
  color: var(--muted);
}

.word.attention {
  color: var(--accent);
  font-weight: 600;
}

.actions {
  display: flex;
  flex: none;
  gap: 6px;
}

.facts {
  display: grid;
  grid-template-columns: 8em minmax(0, 1fr);
  gap: 6px 12px;
  margin: 0;
}

.facts dt {
  color: var(--muted);
}

.facts dd {
  display: flex;
  gap: 6px;
  align-items: center;
  margin: 0;
}

.steps {
  display: grid;
  gap: 2px;
  margin: 0;
  padding-left: 22px;
}

.steps li {
  padding: 2px 0;
}

.steps li > * + * {
  margin-left: 8px;
}

.steps .done .step-name {
  color: var(--muted);
}

.step-word {
  color: var(--muted);
  font-size: var(--text-s);
}

.steps .waiting .step-word,
.steps .working .step-word {
  color: var(--accent);
  font-weight: 600;
}

.halt {
  color: var(--accent);
  font-size: var(--text-s);
  font-weight: 600;
}

.criteria,
.artifacts,
.derived {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.criteria li {
  display: flex;
  gap: 8px;
  align-items: center;
}

.artifacts li {
  display: grid;
  grid-template-columns: auto auto minmax(0, 1fr) auto auto;
  gap: 10px;
  align-items: center;
  padding: 6px 8px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.a-name {
  font-weight: 600;
}

.a-actions {
  display: flex;
  gap: 4px;
}

.path {
  color: var(--muted);
  font-size: var(--text-s);
}

.muted {
  color: var(--muted);
}

.derived li {
  display: flex;
  gap: 10px;
}

.link {
  padding: 0;
  color: var(--accent);
  font: inherit;
  font-family: var(--mono);
  background: none;
  border: 0;
  cursor: pointer;
}
</style>

<style scoped>
/* Nur im Clickdummy: simuliert das Ende eines Laufs, gestrichelt wie der Knopf „Prototyp“. */
.sim {
  align-self: center;
  border-style: dashed;
}
</style>
