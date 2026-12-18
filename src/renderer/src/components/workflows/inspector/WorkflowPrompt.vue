<script setup lang="ts">
import { computed, nextTick, reactive, ref, useId, useTemplateRef, watch } from 'vue'
import { templateReferences } from '../../../../../shared/workflows/bindings'
import type { WorkflowDefinition, WorkflowNode } from '../../../../../shared/workflows/model'
import { fieldSources, previewPrompt, setting, skillName } from '../../../workflows/forms'
import { useMessages } from '../../../composables/use-i18n'
import { useExplorerStore } from '../../../stores/explorer'
import ModalDialog from '../../ui/ModalDialog.vue'
import FileSearch from '../../search/FileSearch.vue'

const props = defineProps<{ doc: WorkflowDefinition; node: WorkflowNode; editable: boolean }>()
const emit = defineEmits<{ patch: [settings: Record<string, unknown>] }>()
const t = useMessages()
const labels = computed(() => t.value.workflows.canvas.fields)
const showSkills = computed(() => props.node.kind === 'prompt' || props.node.kind === 'agent')
const showPicker = computed(() => props.editable && picking.value)
const showEditor = computed(() => props.editable && expanded.value)
const title = computed(() => (props.node.kind === 'service' ? labels.value.command : labels.value.instructions))
const explorer = useExplorerStore()
const skillList = useId()
const skills = computed(() => {
  const names = new Set<string>()
  for (const row of explorer.rows) {
    const name = skillName(row.path)
    if (name) names.add(name)
  }
  for (const n of props.doc.nodes) {
    const name = setting(n.settings, 'skill')
    if (name) names.add(name)
  }
  return [...names]
})
const picking = ref<'file' | 'skill'>()
const expanded = ref(false)
const testing = ref(false)
const examples = reactive(new Map<string, string>())
const prompt = ref('')
const editor = useTemplateRef('editor')
const sources = computed(() => fieldSources(props.doc, props.node.id))
const used = computed(() => {
  const keys = templateReferences(prompt.value) ?? []
  return sources.value.filter((s) => keys.includes(s.key))
})
const preview = computed(() => previewPrompt(prompt.value, sources.value, examples))
watch(
  () => setting(props.node.settings, 'prompt'),
  (value) => {
    prompt.value = value
  },
  { immediate: true }
)
function save() {
  if (prompt.value !== setting(props.node.settings, 'prompt')) emit('patch', { prompt: prompt.value })
}
async function insert(value: string) {
  const box = editor.value
  if (!box || !value) return
  const start = box.selectionStart
  prompt.value = prompt.value.slice(0, start) + value + prompt.value.slice(box.selectionEnd)
  save()
  await nextTick()
  box.focus()
  box.setSelectionRange(start + value.length, start + value.length)
}
function variable(select: HTMLSelectElement) {
  if (select.value) void insert('{{' + select.value + '}}')
  select.value = ''
}
const invalidSkill = ref(false)
function picked(path: string) {
  if (picking.value === 'file') void insert('@' + path)
  else {
    const skill = skillName(path)
    invalidSkill.value = !skill
    if (skill) emit('patch', { skill })
  }
  picking.value = undefined
}
</script>
<template>
  <template v-if="showSkills">
    <label class="field"
      ><span class="caption">{{ labels.skill }}</span>
      <input
        :list="skillList"
        :value="setting(node.settings, 'skill')"
        @change="emit('patch', { skill: ($event.target as HTMLInputElement).value.trim() || undefined })"
      />
    </label>
    <datalist :id="skillList"><option v-for="name in skills" :key="name" :value="name" /></datalist>
    <button type="button" class="button quiet" @click="picking = 'skill'">{{ labels.findSkill }}</button>
    <p v-if="invalidSkill" role="alert" class="error">{{ labels.findSkill }}</p>
  </template>
  <label class="field"
    ><span class="caption">{{ title }}</span>
    <textarea ref="editor" v-model="prompt" rows="5" spellcheck="false" @change="save" />
  </label>
  <select :aria-label="labels.insert" @change="variable($event.target as HTMLSelectElement)">
    <option value="">{{ labels.insert }}</option>
    <option v-for="source in sources" :key="source.key" :value="source.key">{{ source.key }}</option>
  </select>
  <div class="tools">
    <button class="button quiet" type="button" @click="picking = 'file'">{{ labels.file }}</button>
    <button class="button quiet" type="button" @click="expanded = true">{{ labels.edit }}</button>
    <button class="button quiet" type="button" :aria-pressed="testing" @click="testing = !testing">
      {{ labels.preview }}
    </button>
  </div>
  <template v-if="testing">
    <strong>{{ labels.example }}</strong>
    <p class="hint">{{ labels.previewHint }}</p>
    <label v-for="source in used" :key="source.key" class="field">
      <span class="caption">{{ source.key }} · {{ labels.types[source.type] }}</span>
      <input
        :value="examples.get(source.key)"
        autocomplete="off"
        @input="examples.set(source.key, ($event.target as HTMLInputElement).value)"
      />
    </label>
    <pre v-if="'text' in preview">{{ preview.text }}</pre>
    <p v-else role="status" class="hint">{{ labels.reason[preview.reason] }}</p>
  </template>
  <FileSearch v-if="showPicker" @close="picking = undefined" @open="picked" />
  <ModalDialog v-if="showEditor" class="expanded" :aria-label="title" return-focus @close="expanded = false">
    <label class="field"
      ><strong>{{ title }}</strong><textarea v-model="prompt" autofocus rows="18" @change="save" />
    </label>
    <button
      type="button"
      class="button primary"
      @click="
        save();
        expanded = false
      "
    >
      {{ labels.done }}
    </button>
  </ModalDialog>
</template>
<style scoped>
.tools {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.expanded {
  width: min(720px, 90vw);
  padding: 16px;
}
textarea,
pre {
  font-family: var(--mono);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  resize: vertical;
  min-width: 0;
}
pre {
  margin: 0;
  padding: 8px;
  background: var(--inset);
}
</style>
