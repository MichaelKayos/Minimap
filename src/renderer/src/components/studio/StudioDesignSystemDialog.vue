<script setup lang="ts">
/**
 * Die Dialoge ohne Session (design-systems/06, D8, D13, D29, aus dem
 * Clickdummy): „DESIGN.md importieren“ aus derselben Liste wie „Nicht
 * eingerichtet“ und „Andere Datei …“ (Dateiwahl des Systems), „Duplizieren“
 * mit „<Name> (Kopie)“ und „DESIGN.md einrichten“ mit „Am Ort verknüpfen“
 * vorgewählt. Der Name kommt aus dem Frontmatter; der Fokus steht im ersten
 * Feld. Angelegt wird im Store; ein Grund steht als Wort im Dialog.
 */
import { computed, ref, watch } from 'vue'
import type { DesignSystemDialogRequest, CreateFailure } from '../../stores/studio-design-systems'
import { useStudioDesignSystemsStore } from '../../stores/studio-design-systems'
import { useMessages } from '../../composables/use-i18n'
import ModalDialog from '../ui/ModalDialog.vue'
import StudioDialogHeading from './StudioDialogHeading.vue'
import './studio-dialog.css'

type Shown = Exclude<DesignSystemDialogRequest, { kind: 'delete' }>

const props = defineProps<{ request: Shown }>()
const emit = defineEmits<{ close: [] }>()
const t = useMessages()
const store = useStudioDesignSystemsStore()
const words = computed(() => t.value.studio.designSystems)

const unset = computed(() => store.snapshot.unset)
/** Die Datei aus „Andere Datei …“, mit dem Namen aus ihrem Frontmatter. */
const chosen = ref<{ path: string; name?: string | undefined }>()
const file = ref(unset.value[0]?.path ?? '')
const mode = ref<'link' | 'import'>('link')
const name = ref(initialName())
const failure = ref<CreateFailure | 'unreadable'>()
const pending = ref(false)

function nameOf(path: string): string {
  if (chosen.value?.path === path) return chosen.value.name ?? ''
  return unset.value.find((entry) => entry.path === path)?.name ?? ''
}

function initialName(): string {
  const request = props.request
  if (request.kind === 'duplicate') {
    const from = store.systems.find(({ id }) => id === request.id)?.name ?? ''
    return words.value.duplicateDialog.copy(from)
  }
  return nameOf(request.kind === 'setup' ? request.path : file.value)
}

// Der Name folgt dem Frontmatter der gewählten Datei.
watch(file, (path) => void (name.value = nameOf(path)))

const title = computed(() => {
  const kind = props.request.kind
  if (kind === 'duplicate') return words.value.duplicateDialog.title
  return kind === 'setup' ? words.value.setupDialog.title : words.value.importDialog.title
})
const subtitle = computed(() => {
  const request = props.request
  if (request.kind === 'setup') return request.path
  if (request.kind === 'duplicate') return store.systems.find(({ id }) => id === request.id)?.name ?? ''
  return ''
})
const submitLabel = computed(() => {
  const kind = props.request.kind
  if (kind === 'duplicate') return words.value.duplicateDialog.submit
  return kind === 'setup' ? words.value.setupDialog.submit : words.value.importDialog.submit
})
const possible = computed(() => !pending.value && !!name.value.trim() && (props.request.kind !== 'add' || !!file.value))
const reason = computed(() => {
  const reasons: Partial<Record<string, string>> = words.value.createReasons
  return failure.value && (reasons[failure.value] ?? words.value.createReasons.other)
})

async function chooseOther(): Promise<void> {
  failure.value = undefined
  const result = await store.chooseFile()
  if (!result) return
  if ('reason' in result) {
    failure.value = result.reason === 'unreadable' ? 'unreadable' : 'failed'
    return
  }
  chosen.value = result
  file.value = result.path
  name.value = result.name ?? ''
}

function create(label: string): Promise<CreateFailure | undefined> {
  const request = props.request
  if (request.kind === 'duplicate') return store.duplicate(request.id, label)
  if (request.kind === 'setup') {
    if (mode.value === 'link') return store.linkInPlace(request.path, label)
    return store.importDesign({ project: request.path }, label)
  }
  const source = chosen.value?.path === file.value ? { chosen: file.value } : { project: file.value }
  return store.importDesign(source, label)
}

async function submit(): Promise<void> {
  if (!possible.value) return
  pending.value = true
  failure.value = await create(name.value.trim())
  pending.value = false
}

function cancel(): void {
  if (!pending.value) emit('close')
}
</script>

<template>
  <ModalDialog
    class="modal-dialog form-dialog studio-dialog studio-design-system-dialog"
    aria-labelledby="studio-design-system-title"
    :busy="pending"
    @close="cancel"
  >
    <StudioDialogHeading title-id="studio-design-system-title" :title="title" @close="cancel">
      <p v-if="subtitle" class="subtitle mono">{{ subtitle }}</p>
    </StudioDialogHeading>
    <form @submit.prevent="submit">
      <div class="fields">
        <fieldset v-if="request.kind === 'setup'" class="group">
          <legend class="visually-hidden">{{ words.setupDialog.title }}</legend>
          <label class="choice">
            <input v-model="mode" type="radio" value="link" autofocus data-mode="link" />{{ words.setupDialog.link }}
          </label>
          <label class="choice">
            <input v-model="mode" type="radio" value="import" data-mode="import" />{{ words.setupDialog.import }}
          </label>
        </fieldset>
        <fieldset v-if="request.kind === 'add'" class="group">
          <legend class="caption">{{ words.importDialog.file }}</legend>
          <label v-for="(entry, i) in unset" :key="entry.path" class="choice">
            <input v-model="file" type="radio" :value="entry.path" :autofocus="i === 0" />
            <code>{{ entry.path }}</code>
          </label>
          <label v-if="chosen" class="choice">
            <input v-model="file" type="radio" :value="chosen.path" />
            <code>{{ chosen.path }}</code>
          </label>
          <button
            type="button"
            class="button quiet other"
            :autofocus="!unset.length"
            data-choose-file
            @click="chooseOther"
          >
            {{ words.importDialog.other }}
          </button>
        </fieldset>
        <label class="field">
          <span class="caption">{{ words.dialogName }}</span>
          <input
            v-model="name"
            type="text"
            autocomplete="off"
            spellcheck="false"
            maxlength="120"
            :autofocus="request.kind === 'duplicate'"
            data-design-name
          />
        </label>
        <p v-if="reason" class="failure" role="alert">{{ reason }}</p>
      </div>
      <div class="actions">
        <button type="button" class="button quiet" :disabled="pending" @click="cancel">
          {{ words.cancel }} <kbd>Esc</kbd>
        </button>
        <button type="submit" class="button primary" :disabled="!possible">{{ submitLabel }} <kbd>Enter</kbd></button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
.group {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  border: 0;
}

.choice {
  display: flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
}

.choice code {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.other {
  justify-self: start;
  padding-inline: 4px;
}

.mono {
  font-family: var(--mono);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}
</style>
