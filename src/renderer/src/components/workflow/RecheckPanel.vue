<script setup lang="ts">
import { computed, nextTick, useTemplateRef } from 'vue'
import type { Recheck } from '../../composables/use-recheck'
import { retainedProofs } from '../../../../shared/workflow/recheck'
import type { ReviewOverview } from '../../../../shared/workflow/review-overview'
import type { ReviewNote } from '../../../../shared/workflow/review-notes'
import RecheckItem from './RecheckItem.vue'
import RecheckChanges from './RecheckChanges.vue'
import { useMessages } from '../../composables/use-i18n'
const props = defineProps<{ state: Recheck; model: ReviewOverview; head: string | null }>()
defineEmits<{ inspect: [note: ReviewNote]; file: [path: string] }>()
const t = useMessages()
const words = computed(() => t.value.workflow.review.recheck)
const panel = useTemplateRef('panel')
const retained = computed(() => (props.state.latest ? retainedProofs(props.state.latest, props.model.decision) : []))
function focus(index = 0) {
  const buttons = panel.value?.querySelectorAll<HTMLButtonElement>('.confirm-fix')
  const next =
    buttons?.[index] ?? buttons?.[0] ?? panel.value?.querySelector<HTMLElement>('.inspect,.undo-fix') ?? panel.value
  next?.focus()
}
async function confirm(index?: number) {
  const id = index === undefined ? undefined : props.state.ready[index]?.note.id
  if (index !== undefined && !id) return
  if (await props.state.confirm(id)) {
    await nextTick()
    focus(index)
  }
}
async function undo() {
  if (await props.state.undo()) {
    await nextTick()
    focus()
  }
}
defineExpose({ focus })
</script>
<template>
  <section v-if="state.latest" class="recheck" ref="panel" tabindex="-1">
    <h2>{{ words.heading }}</h2>
    <p class="task">{{ state.latest.action.task }}</p>
    <div class="summary">
      <strong role="status">{{ words.count(state.ready.length) }}</strong>
      <button
        v-if="state.ready.length > 1"
        type="button"
        class="button quiet confirm-all"
        :disabled="state.busy"
        @click="confirm()"
      >
        {{ words.all }}
      </button>
      <button v-if="state.undoable" type="button" class="button quiet undo-fix" :disabled="state.busy" @click="undo">
        {{ words.undo }}
      </button>
    </div>
    <p role="alert" v-if="state.failed">{{ t.workflow.ticketNotes.conflict }}</p>
    <RecheckItem
      v-for="(row, index) in [...state.ready, ...state.open]"
      :key="row.note.id"
      :row="row"
      :busy="state.busy"
      @confirm="confirm(index)"
      @inspect="$emit('inspect', row.note)"
    />
    <RecheckChanges
      :state="state"
      :head="head"
      :previous="state.latest"
      :retained="retained"
      @file="$emit('file', $event)"
    />
  </section>
  <p v-else-if="state.unavailable" role="status">{{ words.missing }}</p>
</template>
<style scoped src="./recheck.css"></style>
