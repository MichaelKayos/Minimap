<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowsStore } from '../../stores/workflows'
import { useWorkflowSkillsStore } from '../../stores/workflow-skills'
import { newestPublished } from '../../../../shared/workflows/newest-version'
import { skillMenu, type SkillMode } from '../../workflows/skill-dialog'
import { libraryTemplates, type LibraryAction } from '../../workflows/library'
import { workflowFile } from '../../../../shared/workflows/autopilots/library'
import { validateWorkflow } from '../../../../shared/workflows/validation'
import type { WorkflowDefinition } from '../../../../shared/workflows/model'
import ModalDialog from '../ui/ModalDialog.vue'
import AppIcon from '../ui/AppIcon.vue'
import WorkflowActionFields from './WorkflowActionFields.vue'
import WorkflowVersionPicker from './WorkflowVersionPicker.vue'

const props = defineProps<{ action: LibraryAction; example?: string | undefined; error: string; busy: boolean }>()
const emit = defineEmits<{
  close: []
  submit: [name: string, example: string]
  choose: [action: LibraryAction]
  accept: []
  transfer: []
  skill: [mode: SkillMode]
}>()
const store = useWorkflowsStore()
const t = useMessages()
const l = computed(() => t.value.workflows.library)
const doc = computed(() => store.draft)
const archived = computed(() => doc.value?.settings?.['archived'] === true)
const title = computed(() => {
  if (props.action === 'create') return t.value.workflows.newWorkflow
  if (props.action === 'menu') return doc.value?.name || l.value.menu
  if (props.action === 'archive' && archived.value) return l.value.unarchive
  return l.value[props.action]
})
/** Das Menü nennt die Fassung, wie der Dialog des Skills (workflows/32). */
const subtitle = computed(() => {
  if (props.action !== 'menu' || !doc.value) return undefined
  if (archived.value) return l.value.archived
  return doc.value.version ? l.value.published + ' · ' + doc.value.version : l.value.draft
})
const examples = computed(() => libraryTemplates(l.value))
const skills = useWorkflowSkillsStore()
/** Nur die neueste veröffentlichte Fassung bietet den Skill an (workflows/32, S3, S15). */
const skillModes = computed(() => {
  const id = doc.value?.id
  if (!id || !doc.value?.version || store.conflict) return []
  return newestPublished(store.listing.items, id)?.file === store.base?.file ? skillMenu(skills.rows[id]) : []
})
const example = ref(props.example ?? '')
const versions = computed(() =>
  store.listing.items.filter((i) => i.id === doc.value?.id && i.file !== store.base?.file)
)
const target = ref(versions.value[0]?.file ?? '')
const other = shallowRef<WorkflowDefinition>()
const unavailable = ref(false)
const sourceName = doc.value?.name ?? ''
const name = ref(initialName())

const blocked = computed(() =>
  props.action === 'publish' && doc.value
    ? validateWorkflow(doc.value).findings.filter((f) => f.severity === 'error')
    : []
)
const named = computed(() => ['create', 'copy', 'rename', 'restore'].includes(props.action))
const invalid = computed(() => {
  if (named.value) return !workflowFile(name.value)
  if (props.action === 'publish') return !/^\S+$/.test(name.value.trim()) || blocked.value.length > 0
  return false
})
const menu = computed<LibraryAction[]>(() => {
  if (store.conflict) return ['compare']
  if (doc.value?.version) return ['restore', 'compare', 'copy']
  return ['rename', 'copy', 'compare', 'archive', 'remove']
})
function initialName() {
  if (props.action === 'create') return examples.value.find((d) => d.id === example.value)?.name ?? ''
  if (props.action === 'publish') return 'v' + (versions.value.length + 1)
  if (props.action === 'rename') return sourceName
  return sourceName + ' ' + l.value.copySuffix
}
watch(example, () => {
  name.value = initialName()
})
const compared = computed(() => props.action === 'compare' && doc.value)
const comparisonNotice = computed(() => (unavailable.value ? t.value.workflows.missing : l.value.loading))
const canAccept = computed(() => props.action === 'compare' && other.value && store.conflict)
const canSubmit = computed(() => props.action !== 'menu' && props.action !== 'compare')
const disabled = computed(() => invalid.value || props.busy)
const submitText = computed(() => (props.action === 'create' ? t.value.workflows.create : title.value))
const issues = computed(() =>
  blocked.value.map((issue) => t.value.workflows.canvas.findings[issue.code] + ' · ' + issue.elementId)
)
const items = computed(() =>
  menu.value.map((action) => ({
    action,
    blocked: props.busy || (action === 'compare' && !versions.value.length && !store.conflict),
    text:
      action === 'create'
        ? t.value.workflows.create
        : action === 'archive' && archived.value
          ? l.value.unarchive
          : l.value[action]
  }))
)
function submit() {
  if (canSubmit.value && !disabled.value) emit('submit', name.value.trim(), example.value)
}
async function loadOther(file: string) {
  if (store.conflict) return store.conflict.external
  try {
    return await store.peek(file)
  } catch {
    return undefined
  }
}
watch(
  target,
  async (file, _, onCleanup) => {
    if (!compared.value || (!file && !store.conflict)) return
    other.value = undefined
    unavailable.value = false
    let current = true
    onCleanup(() => {
      current = false
    })
    const result = await loadOther(file)
    if (!current) return
    if (result && !('reason' in result)) other.value = result.definition
    else unavailable.value = true
  },
  { immediate: true }
)
</script>
<template>
  <ModalDialog
    class="modal-dialog form-dialog workflow-action"
    :class="{ wide: action === 'compare' }"
    aria-labelledby="workflow-action-title"
    :busy="busy"
    return-focus
    @close="emit('close')"
  >
    <form @submit.prevent="submit">
      <header class="dialog-heading">
        <div>
          <h1 id="workflow-action-title">{{ title }}</h1>
          <p v-if="subtitle" class="subtitle">{{ subtitle }}</p>
        </div>
        <button
          class="button quiet close"
          type="button"
          :disabled="busy"
          :aria-label="t.workflows.canvas.close"
          @click="emit('close')"
        >
          <AppIcon name="close" />
        </button>
      </header>
      <div class="content">
        <div v-if="action === 'menu'" class="choices">
          <button type="button" class="button" data-action="transfer" :disabled="busy" @click="emit('transfer')">
            {{ l.transfer }}
          </button>
          <button
            v-for="item in items"
            :key="item.action"
            type="button"
            class="button"
            :data-action="item.action"
            :disabled="item.blocked"
            @click="emit('choose', item.action)"
          >
            {{ item.text }}
          </button>
          <button
            v-for="mode in skillModes"
            :key="mode"
            type="button"
            class="button"
            :data-action="'skill-' + mode"
            :disabled="busy"
            @click="emit('skill', mode)"
          >
            {{ t.workflows.skillDialog.menu[mode] }}
          </button>
        </div>
        <WorkflowVersionPicker
          v-else-if="compared"
          v-model="target"
          :versions="versions"
          :compared="compared"
          :other="other"
          :notice="comparisonNotice"
          :external="!!store.conflict"
        />
        <WorkflowActionFields
          v-else
          :action="action"
          v-model:name="name"
          v-model:example="example"
          :examples="examples"
          :named="named"
          :issues="issues"
        />
        <p v-if="error" role="alert" class="error">{{ error }}</p>
      </div>
      <footer class="dialog-actions">
        <button class="button quiet" type="button" :disabled="busy" @click="emit('close')">{{ l.cancel }}</button>
        <button v-if="canAccept" class="button" type="button" @click="emit('accept')">
          {{ l.accept }}
        </button>
        <button
          v-else-if="canSubmit"
          type="submit"
          class="button"
          :class="action === 'remove' ? 'danger' : 'primary'"
          :disabled="disabled"
        >
          {{ submitText }}
        </button>
      </footer>
    </form>
  </ModalDialog>
</template>
<style scoped>
.workflow-action {
  width: min(440px, calc(100vw - 32px));
}
.workflow-action.wide {
  width: min(880px, calc(100vw - 32px));
}
form {
  display: flex;
  flex-direction: column;
  max-height: calc(100vh - 36px);
}
.dialog-heading h1 {
  overflow-wrap: anywhere;
}
.content {
  padding: 16px;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
  overflow: auto;
  overflow-wrap: anywhere;
}
.choices {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 8px;
}
.choices .button {
  white-space: normal;
}
</style>
