<script setup lang="ts">
/**
 * Dialoge am Deliverable: „Neue Session“ mit dem Startauftrag der Methode (M19, M6), „Zuweisen an“
 * mit den Agenten, die die Methode anbieten, zuerst (M9, M19), und „Umsetzung ableiten“ (M22).
 * Nichts wird ohne Bestätigung zugestellt.
 */
import { computed, ref, watch } from 'vue'
import ModalDialog from '@src/renderer/src/components/ui/ModalDialog.vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import '@src/renderer/src/components/studio/studio-dialog.css'
import { agents, method, useModel } from './model'
import { derivePrompt, startPrompt, t } from './texte'

const model = useModel()
const s = model.state
const dialog = computed(() => (s.dialog && s.dialog.kind !== 'method' ? s.dialog : null))
const d = computed(() => model.deliverable(dialog.value?.deliverable))
const prompt = ref('')
const agent = ref('')
const targetArea = ref('kundenportal')

const ordered = computed(() => {
  const offered = d.value ? method(d.value.method).offeredBy : []
  return [...agents].sort((a, b) => Number(offered.includes(b)) - Number(offered.includes(a)))
})

watch(
  dialog,
  (now) => {
    const x = d.value
    if (!now || !x) return
    const m = method(x.method)
    if (now.kind === 'session') prompt.value = startPrompt({ method: m.name, id: x.id, title: x.title, steps: m.steps, area: x.area })
    if (now.kind === 'derive') {
      targetArea.value = x.area === 'architecture' ? 'kundenportal' : x.area
      prompt.value = derivePrompt(x.id, targetArea.value)
    }
    if (now.kind === 'assign') agent.value = ordered.value[0] ?? ''
  },
  { immediate: true }
)
watch(targetArea, (area) => {
  if (d.value && dialog.value?.kind === 'derive') prompt.value = derivePrompt(d.value.id, area)
})

const title = computed(() => ({ session: t.session.title, assign: t.assign.title, derive: t.derive.title })[dialog.value?.kind ?? 'session'])
const submitLabel = computed(() => ({ session: t.session.start, assign: t.assign.submit, derive: t.session.start })[dialog.value?.kind ?? 'session'])

function close(): void {
  s.dialog = null
}

function submit(): void {
  const now = dialog.value
  const x = d.value
  if (!now || !x) return
  close()
  if (now.kind === 'session') model.startWork(x.id, prompt.value)
  if (now.kind === 'assign') model.assign(x.id, agent.value)
  if (now.kind === 'derive') model.derive(x.id, prompt.value)
}
</script>

<template>
  <ModalDialog v-if="dialog && d" :key="dialog.kind" class="modal-dialog form-dialog studio-dialog" aria-labelledby="dl-dialog-title" @close="close">
    <header class="dialog-heading">
      <div class="heading-text">
        <h1 id="dl-dialog-title">{{ title }}</h1>
        <p class="subtitle">{{ d.id }} · {{ d.title }}</p>
      </div>
      <button type="button" class="button quiet close" :aria-label="t.session.cancel" @click="close"><AppIcon name="close" /></button>
    </header>
    <form @submit.prevent="submit">
      <div class="fields">
        <template v-if="dialog.kind === 'assign'">
          <fieldset class="group">
            <legend class="visually-hidden">{{ t.assign.title }}</legend>
            <label v-for="(name, i) in ordered" :key="name" class="choice">
              <input v-model="agent" type="radio" :value="name" :autofocus="i === 0" />
              <span>{{ name }}</span>
              <small v-if="method(d.method).offeredBy.includes(name)">{{ t.assign.offers }}</small>
            </label>
          </fieldset>
        </template>
        <template v-else>
          <label v-if="dialog.kind === 'derive'" class="field">
            <span>{{ t.derive.area }}</span>
            <select v-model="targetArea">
              <option value="kundenportal">kundenportal</option>
              <option value="architecture">architecture</option>
            </select>
          </label>
          <label v-if="dialog.kind === 'session'" class="field">
            <span>{{ t.session.place }}</span>
            <select>
              <option>{{ t.session.windowFolder }}</option>
            </select>
          </label>
          <label class="field">
            <span>{{ t.session.prompt }}</span>
            <textarea v-model="prompt" rows="9" class="prompt" autofocus></textarea>
          </label>
        </template>
      </div>
      <div class="dialog-actions">
        <button type="button" class="button" @click="close">{{ t.session.cancel }}</button>
        <button type="submit" class="button primary">{{ submitLabel }}</button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
.field {
  display: grid;
  gap: 4px;
}

.field > span {
  color: var(--muted);
  font-size: var(--text-s);
}

.prompt {
  font-family: var(--mono);
  font-size: var(--text-s);
}

.group {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  border: 0;
}

.choice {
  display: flex;
  gap: 8px;
  align-items: center;
}

.choice small {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
