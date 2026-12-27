<script setup lang="ts">
import { computed, nextTick, onMounted, useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowsStore } from '../../stores/workflows'
import type { LibraryAction } from '../../workflows/library'
import { workflowFile } from '../../../../shared/workflows/autopilots/library'
import type { WorkflowDefinition } from '../../../../shared/workflows/model'

const props = defineProps<{ action: LibraryAction; examples: WorkflowDefinition[]; named: boolean; issues: string[] }>()
const name = defineModel<string>('name', { required: true })
const example = defineModel<string>('example', { required: true })
const input = useTemplateRef('input')
const store = useWorkflowsStore()
const t = useMessages()
const l = computed(() => t.value.workflows.library)
const caption = computed(() => (props.named ? t.value.workflows.name : l.value.target))
const file = computed(() => (props.named && name.value.trim() ? workflowFile(name.value) || l.value.invalidName : ''))
const hasInput = computed(() => props.named || props.action === 'publish')
onMounted(async () => {
  await nextTick()
  input.value?.focus()
  input.value?.select()
})
</script>
<template>
  <label v-if="action === 'create'" class="field"
    ><span class="caption">{{ l.template }}</span>
    <select v-model="example">
      <option value="">{{ l.blank }}</option>
      <option v-for="item in examples" :key="item.id" :value="item.id">{{ item.name }}</option>
    </select>
  </label>
  <template v-if="action === 'publish'">
    <strong>{{ store.draft?.name }} · {{ l.draft }} → {{ name }}</strong>
    <p class="hint">{{ l.publishHint }}</p>
    <div v-if="issues.length" class="error">
      {{ l.blocked }}
      <ul>
        <li v-for="issue in issues" :key="issue">{{ issue }}</li>
      </ul>
    </div>
  </template>
  <label v-if="hasInput" class="field">
    <span class="caption">{{ caption }}</span>
    <input ref="input" v-model="name" required maxlength="200" />
    <small v-if="file" :class="{ error: !workflowFile(name) }">{{ file }}</small>
  </label>
  <template v-else><strong>{{ store.draft?.name }}</strong><span class="path">{{ store.base?.file }}</span></template>
  <p v-if="action === 'remove'" class="hint">{{ l.deleteHint }}</p>
</template>
