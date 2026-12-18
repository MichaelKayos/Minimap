<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import type { InboxGrant } from '../../../../shared/agent-inbox/access'
import { inboxProfileId } from '../../../../shared/agent-inbox/profile-edit'
import { agentProfileDir, agentProfileFile } from '../../../../shared/agent-profiles/files'
import { mergeTemplates } from '../../../../shared/workflow/templates'
import { profileProblem, profileTargets } from '../../agent-inbox/profiles'
import { useMessages } from '../../composables/use-i18n'
import { useInboxProfileEditor } from '../../composables/use-inbox-profile-editor'
import { useOpenFile } from '../../composables/use-open-file'
import { useInboxStore } from '../../stores/inbox'
import { useInboxViewStore } from '../../stores/inbox-view'
import { useWorkflowTemplatesStore } from '../../stores/workflow-templates'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import InboxProfileFields from './InboxProfileFields.vue'
import InboxProfileList from './InboxProfileList.vue'
import InboxProfilePreset from './InboxProfilePreset.vue'

const props = defineProps<{ initial: 'list' | 'new'; editId?: string | undefined; grant?: InboxGrant | undefined }>()
const emit = defineEmits<{ close: [] }>()

const t = useMessages()
const inbox = useInboxStore()
const templatesStore = useWorkflowTemplatesStore()
const openFile = useOpenFile()
const form = useTemplateRef('form')
const memory = useInboxViewStore()

async function focusName(): Promise<void> {
  await nextTick()
  form.value?.querySelector<HTMLElement>('input[autofocus]')?.focus()
}
const editor = useInboxProfileEditor(
  { initial: props.initial, editId: props.editId, grant: props.grant },
  {
    open: (profileId) => inbox.openProfile(profileId),
    preview: (command) => inbox.previewProfile(command),
    save: (command) => inbox.saveProfile(command),
    marks: () => memory.preferences.marks,
    rememberMarks: (marks) => memory.configure({ marks }),
    close: () => emit('close'),
    focus: focusName
  }
)
const { requested, dialog, busy, error, fields, prep, preset, mark, preview, review, canContinue, id } = editor
const { cancel, newProfile, editProfile, save } = editor
onBeforeUnmount(editor.dispose)
onMounted(() => {
  if (props.editId) void editProfile(props.editId)
})

function togglePreview(event: Event) {
  if (event.target instanceof HTMLDetailsElement) editor.setPreviewOpen(event.target.open)
}

const shownId = computed(
  () =>
    requested?.actor.slice(6) ??
    id.value ??
    (fields.value.name.trim() ? inboxProfileId(fields.value.name) : t.value.inboxProfile.newId)
)
const diagnostics = computed(() => inbox.snapshot.diagnostics.filter(({ kind }) => kind === 'profile'))
const total = computed(() => inbox.profiles.length + diagnostics.value.length)
const targets = computed(() => profileTargets(id.value, fields.value, inbox.profiles, t.value.inbox.owner))
const templates = computed(() => mergeTemplates(templatesStore.builtinTemplates, templatesStore.templates))
const heading = computed(() =>
  dialog.value.kind === 'list'
    ? t.value.inbox.agents
    : dialog.value.kind === 'new'
      ? t.value.inbox.newAgent
      : fields.value.name
)
const submitLabel = computed(() =>
  prep.value ? t.value.inboxProfile.continue : review.value ? t.value.inboxProfile.allow : t.value.inboxProfile.save
)

function editFile(): void {
  const path = id.value && agentProfileFile(id.value)
  if (!path) return
  emit('close')
  void openFile(path)
}
</script>

<template>
  <ModalDialog
    class="modal-dialog form-dialog profile-dialog"
    :class="{ narrow: prep, wide: dialog.kind === 'list' }"
    aria-labelledby="inbox-profile-title"
    :busy="busy"
    return-focus
    @close="emit('close')"
  >
    <form ref="form" class="profile-form" @submit.prevent="save">
      <header class="dialog-heading">
        <div>
          <h1 id="inbox-profile-title" class="profile-title">
            {{ heading }}
          </h1>
          <p v-if="dialog.kind === 'list'" class="subtitle">
            {{ t.inboxProfile.countIn(total) }} <span class="path">{{ agentProfileDir }}/</span>
          </p>
          <p v-else-if="!prep" class="subtitle path">{{ agentProfileFile(shownId) }}</p>
        </div>
        <button
          class="button quiet close"
          type="button"
          :aria-label="t.inboxProfile.close"
          :disabled="busy"
          @click="emit('close')"
        >
          <AppIcon name="close" />
        </button>
      </header>
      <div class="body">
        <InboxProfileList
          v-if="dialog.kind === 'list'"
          :profiles="inbox.profiles"
          :diagnostics="diagnostics"
          :busy="busy"
          @edit="editProfile"
        />
        <InboxProfilePreset v-else-if="prep" v-model="fields" v-model:preset="preset" />
        <template v-else-if="review">
          <strong>{{ t.inboxProfile.rightsTitle }}</strong>
          <p>
            {{ t.inboxProfile.capabilities[fields.capabilityProfile] }} · {{ t.inbox.involvement[fields.activation] }}
          </p>
          <p>{{ t.inboxProfile.targets }} · {{ fields.allowedTargets.join(', ') }}</p>
        </template>
        <template v-else>
          <InboxProfileFields
            v-model="fields"
            v-model:mark="mark"
            :id="shownId"
            :targets="targets"
            :templates="templates"
          />
          <details @toggle="togglePreview">
            <summary>{{ t.inboxProfile.preview }}</summary>
            <pre v-if="preview">{{ preview.markdown }}</pre>
          </details>
        </template>
        <p v-if="error" class="error" role="alert">{{ profileProblem(error, t) }}</p>
      </div>
      <footer v-if="dialog.kind === 'list'" class="actions">
        <button class="button left" type="button" :disabled="busy" @click="newProfile">
          <AppIcon name="plus" />{{ t.inbox.newAgent }}
        </button>
        <button class="button" type="button" :disabled="busy" @click="emit('close')">{{ t.inboxProfile.close }}</button>
      </footer>
      <footer v-else class="actions">
        <button v-if="id && !review" class="button quiet left" type="button" :disabled="busy" @click="editFile">
          <AppIcon name="file" />{{ t.inboxProfile.openFile }}
        </button>
        <button class="button" type="button" :disabled="busy" @click="cancel">{{ t.inboxProfile.cancel }}</button>
        <button class="button primary" type="submit" :disabled="busy || !canContinue">
          {{ submitLabel }}
        </button>
      </footer>
    </form>
  </ModalDialog>
</template>

<style scoped>
.profile-dialog {
  width: min(580px, calc(100vw - 24px));
  overflow: hidden;
}

.profile-dialog.wide {
  width: min(760px, calc(100vw - 24px));
}

.profile-form {
  display: flex;
  flex-direction: column;
  max-height: calc(100vh - 34px);
}

.profile-title,
.path {
  overflow-wrap: anywhere;
}

.body {
  display: grid;
  gap: 12px;
  min-height: 0;
  overflow: auto;
  padding: 12px 16px;
  overscroll-behavior: contain;
}

.left {
  margin-inline-end: auto;
}
.profile-dialog.narrow {
  width: min(480px, calc(100vw - 24px));
}
summary {
  font-weight: 600;
  cursor: pointer;
}
pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  user-select: text;
  background: var(--inset);
  padding: 12px;
  font-size: var(--text-s);
}
</style>
