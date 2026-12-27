<script setup lang="ts">
import { computed } from 'vue'
import { MOST_PARALLEL } from '../../../../../shared/workflows/autopilots/limits'
import { useAutopilotForm, type AutopilotSubject } from '../../../composables/use-autopilot-form'
import { useMessages } from '../../../composables/use-i18n'
import { useWorkflowAutopilotsStore } from '../../../stores/workflow-autopilots'
import { isOn } from '../../../../../shared/workflows/autopilots/list'
import { problemText } from '../../../workflows/autopilots/lines'
import { factWords } from '../../../workflows/facts'
import { rightTexts } from '../../../workflows/autopilots/rights'
import { texts } from '../../../workflows/autopilots/texts'
import AppIcon from '../../ui/AppIcon.vue'
import ModalDialog from '../../ui/ModalDialog.vue'
import MissedOccurrences from '../triggers/MissedOccurrences.vue'
import AutopilotPoints from './AutopilotPoints.vue'
import AutopilotPulls from './AutopilotPulls.vue'
import AutopilotStart from './AutopilotStart.vue'

/** Autopilot einrichten, ändern, einschalten und entfernen (workflows/76); was er darf, steht vor dem Klick da. */
const props = defineProps<{ subject: AutopilotSubject }>()
const emit = defineEmits<{ close: []; definitions: [] }>()
const store = useWorkflowAutopilotsStore()
const form = useAutopilotForm(props.subject)
const { existing, name, trigger, chosen, parallel, source, rights, problem, options, missing, open, ready } = form
const { startsPerDay, takeExisting, pulls } = form
const { open: proposal, outdated } = form.proposal
const t = useMessages()
const l = computed(texts)
const done = computed(() => factWords(source.value, t.value.workflows.canvas.fields.facts))
const waiting = computed(() =>
  existing.value?.activation?.status === 'waiting' ? existing.value.activation : undefined
)
const title = computed(() => existing.value?.entry.name ?? l.value.setUpTitle)
const action = computed(() => (existing.value && isOn(existing.value) ? l.value.save : l.value.enable))
/** Ein Vorschlag lässt sich verwerfen, ein eingerichteter Autopilot entfernen. */
const dismissal = computed(() => {
  if (existing.value) return { label: l.value.remove, step: form.remove }
  return proposal.value && { label: l.value.discard, step: form.proposal.discard }
})
const alert = computed(() => {
  if (outdated.value) return l.value.proposal[outdated.value]
  if (problem.value) return problemText(problem.value, t.value.workflows)
  return missing.value.length ? l.value.missing(missing.value.join(', ')) : undefined
})
/** Was den gesperrten Knopf erklärt. */
const reasonId = computed(() => (open.value ? 'autopilot-open' : alert.value ? 'autopilot-alert' : undefined))
async function finish(step: () => Promise<boolean>) {
  if (await step()) emit('close')
}
</script>
<template>
  <ModalDialog
    class="modal-dialog form-dialog autopilot"
    aria-labelledby="autopilot-title"
    return-focus
    :busy="store.busy"
    @close="emit('close')"
  >
    <header class="dialog-heading">
      <h1 id="autopilot-title">{{ title }}</h1>
      <span v-if="proposal" class="from">{{ l.proposedBy(proposal.proposer) }}</span>
    </header>
    <div class="content">
      <label class="field"><span class="caption">{{ l.name }}</span><input v-model="name" data-field="name" /></label>
      <AutopilotStart :trigger="trigger" :settings="source?.settings" @patch="form.patch" @assign="form.assign" />
      <MissedOccurrences v-if="waiting" :row="waiting" :trigger="trigger" />
      <div class="pair">
        <div v-if="open === 'none'" class="field">
          <span class="caption">{{ l.workflow }}</span>
          <button type="button" class="button" data-action="definitions" @click="emit('definitions')">
            {{ t.workflows.library.definitions }}<AppIcon name="right" />
          </button>
        </div>
        <label v-else class="field"
          ><span class="caption">{{ l.workflow }}</span>
          <select
            :value="chosen"
            data-field="workflow"
            @change="form.choose(($event.target as HTMLSelectElement).value)"
          >
            <option v-if="!chosen" value="">{{ l.choose }}</option>
            <option v-for="option in options" :key="option.value" :value="option.value">{{ option.label }}</option>
          </select></label
        >
        <label class="field"
          ><span class="caption">{{ l.parallel }}</span>
          <select v-model="parallel" data-field="parallel">
            <option v-for="count in MOST_PARALLEL" :key="count" :value="count">{{ count }}</option>
          </select></label
        >
      </div>
      <AutopilotPulls
        v-if="pulls.daily"
        v-model:starts="startsPerDay"
        v-model:existing="takeExisting"
        :readable="pulls.existing"
      />
      <AutopilotPoints id="autopilot-done" :title="l.doneWhen" :points="done" />
      <AutopilotPoints id="autopilot-rights" :title="l.rights" :points="rightTexts(rights, t)" />
      <p v-if="alert" id="autopilot-alert" class="error" role="alert">{{ alert }}</p>
    </div>
    <footer class="dialog-actions">
      <button
        v-if="dismissal"
        type="button"
        class="button quiet remove"
        :disabled="store.busy || !!outdated"
        @click="finish(dismissal.step)"
      >
        {{ dismissal.label }}
      </button>
      <p v-if="open" id="autopilot-open" class="dialog-note">{{ l.open[open] }}</p>
      <button type="button" class="button" :disabled="store.busy" @click="emit('close')">{{ l.cancel }}</button>
      <button
        type="button"
        class="button primary"
        :disabled="!ready"
        :aria-describedby="reasonId"
        @click="finish(form.submit)"
      >
        {{ action }}
      </button>
    </footer>
  </ModalDialog>
</template>
<style scoped>
.autopilot {
  width: min(560px, calc(100vw - 32px));
}
.autopilot[open],
.content {
  display: flex;
  flex-direction: column;
}
.content {
  gap: 14px;
  padding: 16px;
  overflow: auto;
  overflow-wrap: anywhere;
}
.content :deep(.field) {
  margin: 0;
}
.content :deep(details) {
  color: var(--muted);
}
.content :deep(details .field) {
  margin-top: 14px;
}
.pair {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 120px;
  gap: 12px;
}
h1 {
  min-width: 0;
  overflow-wrap: anywhere;
}
.from {
  min-width: 0;
  overflow-wrap: anywhere;
  color: var(--muted);
  font-size: var(--text-m);
}
.remove {
  margin-right: auto;
}
</style>
