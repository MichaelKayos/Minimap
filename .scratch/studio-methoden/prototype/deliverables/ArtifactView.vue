<script setup lang="ts">
/**
 * Ein Artefakt als Tab (M1–M4, M13–M15): Minimap rendert die Quelle (Markdown mit Mermaid) selbst; jede
 * Nachricht und jeder Abschnitt trägt die ID der Quelle als `data-testid` (M3). Leiste oben: „Grundlage
 * geändert“ mit Ignorieren · Rückgängig und Übernehmen, „Quelle ungültig“ oder die abgenommene Fassung
 * (nur lesen). Rechts die Rückmeldungen; ein Klick auf eine Nachricht wählt das Ziel.
 */
import { computed } from 'vue'
import ArtifactNotes from './ArtifactNotes.vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import { useModel, type SequenceMessage } from './model'
import { t } from './texte'

const props = defineProps<{ id: string; accepted?: boolean; compact?: boolean }>()
const model = useModel()
const s = model.state
const a = computed(() => model.artifact(props.id))
const changed = computed(() => (props.accepted ? [] : (a.value?.basedOn.filter((b) => b.changed) ?? [])))
const hash = computed(() => s.deliverables.flatMap((d) => d.accepted ?? []).find((x) => x.artifact === props.id)?.hash ?? '')
const messages = computed<SequenceMessage[]>(() => (props.accepted ? (s.snapshots[props.id] ?? a.value?.messages ?? []) : (a.value?.messages ?? [])))
const participants = computed(() => a.value?.participants ?? [])
const notes = computed(() => s.notes.filter((n) => n.artifact === props.id))

function span(m: SequenceMessage): { start: number; end: number; left: boolean } {
  const from = participants.value.indexOf(m.from)
  const to = participants.value.indexOf(m.to)
  return { start: Math.min(from, to) + 1, end: Math.max(from, to) + 1, left: to < from }
}

</script>

<template>
  <div v-if="a" class="artifact">
    <div v-if="accepted" class="bar">
      <AppIcon name="lock" /><span>{{ t.artifact.readOnly(hash) }}</span>
    </div>
    <div v-else-if="s.invalid && a.id === 'af-seq'" class="bar">
      <AppIcon name="warning" /><strong>{{ t.artifact.invalid }}</strong><code>{{ a.path }}</code>
    </div>
    <div v-for="b in changed" :key="b.id" class="bar">
      <strong>{{ t.artifact.basisChanged(model.artifact(b.id)?.name ?? b.id) }}</strong>
      <button type="button" class="button small" @click="model.ignoreBasis(a.id, b.id)">{{ t.artifact.ignore }}</button>
      <button type="button" class="button small primary" @click="model.applyBasis(a.id)">{{ t.artifact.apply }}</button>
    </div>
    <div v-if="!accepted && s.ignored && changed.length === 0" class="bar">
      <span>{{ t.artifact.ignored }}</span>
      <button type="button" class="button small" @click="model.undoIgnore(a.id)">{{ t.artifact.undo }}</button>
    </div>

    <div class="body">
      <div class="page">
        <header class="page-head">
          <div>
            <p class="path">{{ accepted ? `.minimap/studio/accepted/…/${a.path.split('/').pop()}` : a.path }}</p>
            <h1>{{ a.name }}</h1>
            <p v-if="a.basedOn.length" class="muted">
              {{ t.artifact.basedOn }}:
              <button v-for="b in a.basedOn" :key="b.id" type="button" class="link" @click="model.open(`a:${b.id}`)">{{ model.artifact(b.id)?.name }}</button>
            </p>
          </div>
          <button v-if="!accepted" type="button" class="button" @click="s.dialog = { kind: 'method', artifact: a.id }">{{ t.artifact.checkWith }}</button>
        </header>

        <div v-if="participants.length" class="sequence" :style="{ '--cols': participants.length }" :class="{ stale: s.invalid && !accepted && a.id === 'af-seq' }">
          <div v-for="(p, i) in participants" :key="p" class="participant" :style="{ gridColumn: i + 1 }">{{ p }}</div>
          <button
            v-for="(m, row) in messages"
            :key="m.id"
            type="button"
            class="message"
            :data-testid="m.id"
            :class="{ reply: m.reply, left: span(m).left, selected: s.selectedTarget === m.id, added: m.added, noted: notes.some((n) => n.target === m.id) }"
            :style="{ gridColumn: `${span(m).start} / ${span(m).end + 1}`, gridRow: row + 2 }"
            :disabled="accepted"
            @click="s.selectedTarget = s.selectedTarget === m.id ? null : m.id"
          >
            <span class="label">{{ m.label }}</span>
            <span class="arrow" aria-hidden="true"></span>
          </button>
        </div>

        <div v-else-if="a.sections" class="sections">
          <section v-for="sec in a.sections" :key="sec.id" :data-testid="sec.id" class="section">
            <h2>{{ sec.heading }}</h2>
            <p>{{ sec.text }}</p>
          </section>
        </div>

        <div class="sim" aria-label="Clickdummy">
          <button v-if="a.id === 'af-flow'" type="button" class="button small" @click="model.changeFlow()">{{ t.artifact.changeFlow }}</button>
          <button v-if="a.id === 'af-seq' && !accepted" type="button" class="button small" @click="model.changeSequence()">{{ t.artifact.changeSequence }}</button>
        </div>
      </div>

      <ArtifactNotes v-if="!compact" :id="id" :accepted="accepted" class="notes" />
    </div>
  </div>
</template>

<style scoped>
.artifact {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.bar {
  display: flex;
  gap: 8px;
  align-items: center;
  min-height: 36px;
  padding: 0 12px;
  background: var(--surface);
  border-bottom: 1px solid var(--line);
}

.bar .primary {
  margin-left: 0;
}

.bar strong + .button {
  margin-left: auto;
}

.body {
  display: flex;
  flex: 1;
  min-height: 0;
}

.page {
  flex: 1;
  min-width: 0;
  padding: 16px 20px;
  overflow: auto;
}

.page-head {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 16px;
}

.page-head h1 {
  margin: 2px 0;
  font-size: var(--text-l);
}

.path {
  margin: 0;
  color: var(--muted);
  font-family: var(--mono);
  font-size: var(--text-s);
}

.muted {
  margin: 0;
  color: var(--muted);
}

.link {
  margin-left: 4px;
  padding: 0;
  color: var(--accent);
  font: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}

.sequence {
  display: grid;
  grid-template-columns: repeat(var(--cols), minmax(110px, 1fr));
  row-gap: 6px;
  min-width: 520px;
}

.sequence.stale {
  opacity: 0.6;
}

.participant {
  grid-row: 1;
  justify-self: center;
  padding: 4px 10px;
  font-weight: 600;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-s);
}

.message {
  position: relative;
  display: grid;
  margin: 0 calc(50% / var(--cols));
  padding: 6px 4px 10px;
  color: var(--text);
  font: inherit;
  text-align: center;
  background: none;
  border: 1px solid transparent;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.message:hover:not(:disabled) {
  border-color: var(--line-hover);
}

.message.selected {
  border-color: var(--accent);
}

.message.noted .label::after {
  content: ' ●';
  color: var(--accent);
}

.message.added .label {
  font-weight: 600;
}

.message:disabled {
  cursor: default;
}

.label {
  font-size: var(--text-s);
}

.arrow {
  height: 0;
  margin-top: 4px;
  border-top: 1px solid var(--text);
}

.reply .arrow {
  border-top-style: dashed;
}

.sections {
  display: grid;
  gap: 12px;
}

.section h2 {
  margin: 0 0 4px;
  font-size: var(--text-m);
}

.section p {
  margin: 0;
}

.sim {
  display: flex;
  gap: 6px;
  margin-top: 24px;
  padding-top: 8px;
  border-top: 1px dashed var(--line-strong);
}

.sim .button {
  border-style: dashed;
}

.sim:empty {
  display: none;
}

.notes {
  flex: none;
  width: 300px;
  border-left: 1px solid var(--line);
}

</style>
