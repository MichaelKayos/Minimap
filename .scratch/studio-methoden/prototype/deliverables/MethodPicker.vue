<script setup lang="ts">
/**
 * Methodenauswahl „Neues Deliverable“ (M10, M11, M6, M12): Methoden nach Phase, Disziplin als Filter;
 * Titel, Bereich, Zweck und vorgeschlagene Kriterien vor dem Anlegen bearbeitbar. „Prüfen mit …“ zeigt nur
 * Prüfmethoden und hält das Artefakt fest. Ein projektweites Deliverable geht in `project_area`, sonst fragt das Feld.
 */
import { computed, ref, watch } from 'vue'
import ModalDialog from '@src/renderer/src/components/ui/ModalDialog.vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import '@src/renderer/src/components/studio/studio-dialog.css'
import { disciplines, method, methods, phases, useModel, type Discipline } from './model'
import { t } from './texte'

const model = useModel()
const s = model.state
const dialog = computed(() => (s.dialog?.kind === 'method' ? s.dialog : null))
const forArtifact = computed(() => model.artifact(dialog.value?.artifact))

const discipline = ref<Discipline | ''>('')
const chosen = ref('sequenz')
const title = ref('')
const area = ref('')
const purpose = ref('')
const criteria = ref('')

const offered = computed(() =>
  methods.filter((x) => (!discipline.value || x.discipline === discipline.value) && (!forArtifact.value || x.phase === 'check'))
)
const grouped = computed(() =>
  phases.map((p) => ({ phase: p, items: offered.value.filter((x) => x.phase === p) })).filter((g) => g.items.length)
)
const current = computed(() => method(chosen.value))
const areas = computed(() => [...new Set(s.deliverables.map((d) => d.area).concat('kundenportal', 'architecture'))].sort())

watch(
  dialog,
  (now) => {
    if (!now) return
    discipline.value = ''
    chosen.value = now.artifact ? 'heuristik' : 'sequenz'
  },
  { immediate: true }
)
watch(
  [chosen, dialog],
  () => {
    const x = current.value
    const target = forArtifact.value
    title.value = target ? `${x.name} ${target.name}` : x.id === 'sequenz' ? 'Sequenz Checkout: Zeitüberschreitung' : x.name
    purpose.value = x.purpose
    criteria.value = x.criteria.join('\n')
    area.value = dialog.value?.area ?? (x.projectWide ? (s.projectArea ?? '') : 'kundenportal')
  },
  { immediate: true }
)

const canSubmit = computed(() => !!title.value.trim() && !!area.value)

function close(): void {
  s.dialog = null
}

function submit(): void {
  if (!canSubmit.value) return
  const artifact = dialog.value?.artifact
  close()
  model.create({
    methodId: chosen.value,
    title: title.value.trim(),
    area: area.value,
    purpose: purpose.value.trim(),
    criteria: criteria.value.split('\n').map((x) => x.trim()).filter(Boolean),
    artifact
  })
}
</script>

<template>
  <ModalDialog v-if="dialog" class="modal-dialog form-dialog studio-dialog method-dialog" aria-labelledby="method-title" @close="close">
    <header class="dialog-heading">
      <div class="heading-text">
        <h1 id="method-title">{{ forArtifact ? t.picker.checkTitle : t.picker.title }}</h1>
        <p v-if="forArtifact" class="subtitle">{{ forArtifact.name }}</p>
      </div>
      <button type="button" class="button quiet close" :aria-label="t.picker.cancel" @click="close"><AppIcon name="close" /></button>
    </header>
    <form @submit.prevent="submit">
      <div class="layout">
        <div class="methods">
          <div v-if="!forArtifact" class="filters" role="group" :aria-label="t.allDisciplines">
            <button type="button" class="chip-button" :aria-pressed="discipline === ''" @click="discipline = ''">{{ t.allDisciplines }}</button>
            <button v-for="x in disciplines" :key="x" type="button" class="chip-button" :aria-pressed="discipline === x" @click="discipline = x">
              {{ t.discipline[x] }}
            </button>
          </div>
          <fieldset v-for="g in grouped" :key="g.phase" class="phase">
            <legend>{{ t.phase[g.phase] }}</legend>
            <label v-for="x in g.items" :key="x.id" class="choice" :class="{ chosen: chosen === x.id }">
              <input v-model="chosen" type="radio" name="method" :value="x.id" :autofocus="chosen === x.id" />
              <span class="choice-text">
                <span class="choice-name">{{ x.name }}</span>
                <small>{{ t.discipline[x.discipline] }} · {{ t.kind[x.kind] }}<template v-if="x.projectWide"> · {{ t.picker.projectWide }}</template></small>
              </span>
            </label>
          </fieldset>
        </div>
        <div class="fields">
          <label class="field">
            <span>{{ t.picker.name }}</span>
            <input v-model="title" type="text" />
          </label>
          <label class="field">
            <span>{{ t.picker.area }}</span>
            <select v-model="area" :class="{ missing: !area }">
              <option value="" disabled>{{ t.picker.chooseArea }}</option>
              <option v-for="a in areas" :key="a" :value="a">{{ a }}</option>
            </select>
          </label>
          <label class="field">
            <span>{{ t.picker.purpose }}</span>
            <textarea v-model="purpose" rows="2"></textarea>
          </label>
          <label class="field">
            <span>{{ t.picker.criteria }}</span>
            <textarea v-model="criteria" rows="3"></textarea>
          </label>
          <div class="field">
            <span>{{ t.picker.steps }}</span>
            <ol class="steps">
              <li v-for="step in current.steps" :key="step.name">
                {{ step.name }}<small v-if="step.halt" class="halt">{{ t.halt }}</small>
              </li>
            </ol>
          </div>
        </div>
      </div>
      <div class="dialog-actions">
        <button type="button" class="button" @click="close">{{ t.picker.cancel }}</button>
        <button type="submit" class="button primary" :disabled="!canSubmit">{{ t.picker.submit }}</button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
.method-dialog {
  width: min(820px, calc(100vw - 24px));
}

.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  min-height: 0;
}

.methods {
  max-height: 60vh;
  padding: 12px 16px;
  overflow: auto;
  border-right: 1px solid var(--line);
}

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 8px;
}

.chip-button[aria-pressed='true'] {
  color: var(--on-accent);
  background: var(--accent);
}

.phase {
  margin: 0 0 8px;
  padding: 0;
  border: 0;
}

.phase legend {
  padding: 6px 0 2px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.choice {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding: 4px 6px;
  border-radius: var(--radius-s);
}

.choice.chosen {
  background: var(--selected);
}

.choice-text {
  display: grid;
}

.choice small {
  color: var(--muted);
  font-size: var(--text-s);
}

.fields {
  align-content: start;
}

.field {
  display: grid;
  gap: 4px;
}

.field > span {
  color: var(--muted);
  font-size: var(--text-s);
}

.missing {
  border-color: var(--accent);
}

.steps {
  margin: 0;
  padding-left: 20px;
}

.halt {
  margin-left: 6px;
  color: var(--accent);
  font-weight: 600;
}

@media (width < 900px) {
  .layout {
    grid-template-columns: 1fr;
  }

  .methods {
    max-height: 30vh;
    border-right: 0;
    border-bottom: 1px solid var(--line);
  }
}
</style>
