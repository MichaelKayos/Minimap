<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import type { InboxDiagnostic } from '../../../../shared/agent-inbox/model'
import { inboxProfileDir, inboxProfileFile, inboxProfileId } from '../../../../shared/agent-inbox/profile-edit'
import { mergeTemplates } from '../../../../shared/workflow/templates'
import { editableProfile, profileProblem, profileTargets, type ProfileDialog } from '../../agent-inbox/profiles'
import { useMessages } from '../../composables/use-i18n'
import { useOpenFile } from '../../composables/use-open-file'
import { useInboxStore } from '../../stores/inbox'
import { useWorkflowTemplatesStore } from '../../stores/workflow-templates'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import InboxProfileFields from './InboxProfileFields.vue'
import InboxProfileList from './InboxProfileList.vue'

const props = defineProps<{ initial: 'list' | 'new' }>()
const emit = defineEmits<{ close: [] }>()

const t = useMessages()
const inbox = useInboxStore()
const templatesStore = useWorkflowTemplatesStore()
const openFile = useOpenFile()
const dialog = ref<ProfileDialog>({ kind: props.initial })
const busy = ref(false)
const error = ref<InboxDiagnostic['reason']>()
const fields = ref(editableProfile())
const form = useTemplateRef('form')

const id = computed(() => (dialog.value.kind === 'edit' ? dialog.value.id : undefined))
const shownId = computed(
  () => id.value ?? (fields.value.name.trim() ? inboxProfileId(fields.value.name) : t.value.inboxProfile.newId)
)
const diagnostics = computed(() => inbox.snapshot.diagnostics.filter(({ kind }) => kind === 'profile'))
const total = computed(() => inbox.profiles.length + diagnostics.value.length)
const targets = computed(() => profileTargets(id.value, fields.value, inbox.profiles, t.value.inbox.owner))
const templates = computed(() => mergeTemplates(templatesStore.builtinTemplates, templatesStore.templates))

function showList(): void {
  dialog.value = { kind: 'list' }
  error.value = undefined
}

async function focusName(): Promise<void> {
  await nextTick()
  form.value?.querySelector<HTMLElement>('input[autofocus]')?.focus()
}

function newProfile(): void {
  fields.value = editableProfile()
  error.value = undefined
  dialog.value = { kind: 'new' }
  void focusName()
}

async function editProfile(profileId: string): Promise<void> {
  if (busy.value) return
  busy.value = true
  error.value = undefined
  const loaded = await inbox.openProfile(profileId)
  busy.value = false
  if ('reason' in loaded) {
    error.value = loaded.reason
    return
  }
  fields.value = editableProfile(loaded.profile, profileId)
  dialog.value = { kind: 'edit', id: profileId, version: loaded.version }
  await focusName()
}

async function save(): Promise<void> {
  const active = dialog.value
  if (active.kind === 'list' || busy.value || !fields.value.name.trim()) return
  busy.value = true
  error.value = undefined
  const saved = await inbox.saveProfile({ ...active, fields: { ...fields.value } })
  busy.value = false
  if ('reason' in saved) error.value = saved.reason
  else showList()
}

function editFile(): void {
  const path = id.value && inboxProfileFile(id.value)
  if (!path) return
  emit('close')
  void openFile(path)
}
</script>

<template>
  <ModalDialog
    class="modal-dialog form-dialog profile-dialog"
    :class="{ wide: dialog.kind === 'list' }"
    aria-labelledby="inbox-profile-title"
    :busy="busy"
    return-focus
    @close="emit('close')"
  >
    <form ref="form" class="profile-form" @submit.prevent="save">
      <header class="dialog-heading">
        <div>
          <h1 id="inbox-profile-title" class="profile-title">
            {{ dialog.kind === 'list' ? t.inbox.agents : dialog.kind === 'new' ? t.inbox.newAgent : fields.name }}
          </h1>
          <p v-if="dialog.kind === 'list'" class="subtitle">
            {{ t.inboxProfile.countIn(total) }} <span class="path">{{ inboxProfileDir }}/</span>
          </p>
          <p v-else class="subtitle path">{{ inboxProfileFile(shownId) }}</p>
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
        <InboxProfileFields v-else v-model="fields" :id="shownId" :targets="targets" :templates="templates" />
        <p v-if="error" class="error" role="alert">{{ profileProblem(error, t) }}</p>
      </div>
      <footer v-if="dialog.kind === 'list'" class="actions">
        <button class="button left" type="button" :disabled="busy" @click="newProfile">
          <AppIcon name="plus" />{{ t.inbox.newAgent }}
        </button>
        <button class="button" type="button" :disabled="busy" @click="emit('close')">{{ t.inboxProfile.close }}</button>
      </footer>
      <footer v-else class="actions">
        <button v-if="id" class="button quiet left" type="button" :disabled="busy" @click="editFile">
          <AppIcon name="file" />{{ t.inboxProfile.openFile }}
        </button>
        <button class="button" type="button" :disabled="busy" @click="showList">{{ t.inboxProfile.cancel }}</button>
        <button class="button primary" type="submit" :disabled="busy || !fields.name.trim()">
          {{ t.inboxProfile.save }}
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

.subtitle {
  margin: 4px 0 0;
  color: var(--muted);
  font-size: var(--text-s);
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
</style>
