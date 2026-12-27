<script setup lang="ts">
import { computed, nextTick, onMounted, useTemplateRef } from 'vue'
import type { RunbookStep } from '../../../../shared/workflow/runbook'
import RunbookSteps from './RunbookSteps.vue'
import RunbookProgress from './RunbookProgress.vue'
import { useMessages } from '../../composables/use-i18n'
import type { TicketNotes } from '../../composables/use-ticket-notes'
import type { Runbook } from '../../composables/use-runbook'
import ReviewTabHeader from './ReviewTabHeader.vue'
import './runbook.css'
import RunbookEditor from './RunbookEditor.vue'
import './review-tab.css'

const props = defineProps<{ model: Runbook; notes?: TicketNotes }>()
const t = useMessages()
const words = computed(() => t.value.workflow.runbook)

const editor = useTemplateRef('editor')
onMounted(() => props.model.start())
async function edit(step?: RunbookStep) {
  props.model.edit(step)
  await nextTick()
  editor.value?.querySelector('input')?.focus()
}
</script>
<template>
  <section class="review-tab runbook" :aria-label="words.title" @keydown.ctrl.enter.stop @keydown.meta.enter.stop>
    <ReviewTabHeader
      :title="words.title"
      :add="words.add"
      action="add-step"
      :disabled="!model.version || model.busy || !!model.draft"
      @create="edit()"
    />
    <div v-if="model.error" role="alert">
      {{ words.reason[model.error] }}
      <button class="button quiet" type="button" @click="model.load()">{{ words.reload }}</button>
    </div>
    <p v-if="!model.version && model.busy" role="status">{{ words.loading }}</p>
    <div v-if="model.draft" ref="editor">
      <RunbookEditor
        :key="model.draft.id"
        :step="model.draft"
        :busy="model.busy"
        @edit="model.setDraft"
        @save="model.save"
        @cancel="model.setDraft()"
      />
    </div>
    <template v-if="model.version">
      <RunbookProgress v-if="model.steps.length" :model="model" />
      <RunbookSteps :model="model" :notes="notes" @edit="edit" />
    </template>
  </section>
</template>
<style scoped>
.runbook {
  container-type: inline-size;
}
</style>
