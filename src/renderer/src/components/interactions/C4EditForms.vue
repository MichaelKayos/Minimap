<script setup lang="ts">
/**
 * Das Formular des gewählten Reiters im C4-Editor (agent-driven-interactions/51); jede Änderung geht an den Vorschlag,
 * ein abgewiesener JSON-Import meldet seinen Grund dort.
 */
import type { C4Model } from '../../../../shared/interactions/c4/model'
import type { C4ProposalEditing } from '../../composables/use-c4-proposal'
import type { C4EditTab } from '../../interactions/c4-edit-form'
import C4ElementForm from './C4ElementForm.vue'
import C4ModelTools from './C4ModelTools.vue'
import C4RelationForm from './C4RelationForm.vue'
import C4ViewForm from './C4ViewForm.vue'

defineProps<{
  editing: C4ProposalEditing
  model: C4Model
  tab: C4EditTab
  viewId: string
  selectedId?: string | undefined
}>()
</script>

<template>
  <C4ElementForm v-if="tab === 'element'" :model="model" :selected-id="selectedId" @apply="editing.apply" />
  <C4RelationForm v-else-if="tab === 'relation'" :model="model" @apply="editing.apply" />
  <C4ViewForm v-else-if="tab === 'view'" :model="model" :view-id="viewId" @apply="editing.apply" />
  <C4ModelTools v-else :model="model" :tool="tab" @apply="editing.apply" @refuse="editing.refuse" />
</template>
