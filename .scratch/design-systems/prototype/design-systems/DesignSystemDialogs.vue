<script setup lang="ts">
/**
 * Die Dialoge des Entwurfs: „Neue Session“ mit Ort und vorbelegtem Startauftrag für „Aus Beschreibung“ und „Aus dem
 * Projekt ableiten“ (D8, D21, F31), „DESIGN.md importieren“ aus derselben Liste wie „Nicht eingerichtet“ (F27),
 * „Duplizieren“, „DESIGN.md einrichten“ mit „Am Ort verknüpfen“ vorgewählt (D13, F28), „Löschen“ mit Ordner, Session und
 * Umhängen (D15, F30) und „Designsystem wählen“ mit dem aktuellen vorgewählt (D11, F20). Der Fokus steht im ersten Feld.
 */
import { computed, ref, watch } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import ModalDialog from '@src/renderer/src/components/ui/ModalDialog.vue'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { sessionStatusWord, statusClass } from '@src/renderer/src/sessions/status'
import '@src/renderer/src/components/studio/studio-dialog.css'
import { discovered, useModel } from './model'

const { model, t } = useModel()
const app = useMessages()
const s = model.state
const dialog = computed(() => s.dialog)

const name = ref('')
const description = ref('')
const request = ref('')
const requestEdited = ref(false)
const place = ref<'window' | 'worktree'>('window')
const file = ref('')
const linkMode = ref<'link' | 'import'>('link')
const target = ref<string | null>(null)

const deleting = computed(() => (dialog.value?.kind === 'delete' ? model.system(dialog.value.id) : undefined))
const others = computed(() => model.sortedSystems().filter((x) => x.id !== deleting.value?.id))
const affected = computed(() => (deleting.value ? model.linked(deleting.value.id) : []))
const choosing = computed(() => (dialog.value?.kind === 'choose' ? model.prototype(dialog.value.prototype) : undefined))

const folderOf = (value: string) =>
  `.minimap/studio/design-systems/ds-01jfx9${value.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 20) || 'neu'}`

function draftRequest(): string {
  const extra = dialog.value?.kind === 'derive' ? t.deriveExtra : `${t.describeExtra}\n\n${description.value}`
  return t.requestText(name.value || '…', folderOf(name.value), extra)
}

watch(
  dialog,
  (now) => {
    requestEdited.value = false
    description.value = ''
    linkMode.value = 'link'
    place.value = 'window'
    if (!now) return
    if (now.kind === 'describe') {
      name.value = 'Kundenportal dunkel'
      description.value = 'Dunkle Variante des Kundenportals für den Abendmodus, gleiche Komponenten.'
    }
    if (now.kind === 'derive') name.value = 'Projektstil'
    if (now.kind === 'import') file.value = s.unset[0] ?? ''
    if (now.kind === 'duplicate') name.value = t.duplicateDialog.copy(model.system(now.from)?.name ?? '')
    if (now.kind === 'link') name.value = discovered[now.file] ?? ''
    if (now.kind === 'delete') target.value = s.defaultId === now.id ? (others.value[0]?.id ?? null) : s.defaultId
    if (now.kind === 'choose') target.value = model.prototype(now.prototype)?.designSystem ?? null
    request.value = draftRequest()
  },
  { immediate: true }
)
watch([name, description], () => {
  if (!requestEdited.value) request.value = draftRequest()
})
// Der Name folgt dem Frontmatter der gewählten Datei (F27).
watch(file, (now) => {
  if (dialog.value?.kind === 'import') name.value = discovered[now] ?? ''
})

const title = computed(() => {
  const kind = dialog.value?.kind
  if (kind === 'describe' || kind === 'derive') return t.newSession.title
  if (kind === 'import') return t.importDialog.title
  if (kind === 'duplicate') return t.duplicateDialog.title
  if (kind === 'link') return t.linkDialog.title
  if (kind === 'delete') return t.deleteDialog.title
  return t.chooseDialog.title
})
const subtitle = computed(() => {
  const d = dialog.value
  if (!d) return ''
  if (d.kind === 'describe') return t.newSession.describeSubtitle
  if (d.kind === 'derive') return t.newSession.deriveSubtitle
  if (d.kind === 'link') return d.file
  if (d.kind === 'delete') return deleting.value?.name ?? ''
  if (d.kind === 'choose') return choosing.value?.name ?? ''
  if (d.kind === 'duplicate') return model.system(d.from)?.name ?? ''
  return ''
})
const submitLabel = computed(() => {
  const kind = dialog.value?.kind
  if (kind === 'describe' || kind === 'derive') return t.newSession.start
  if (kind === 'import') return t.importDialog.submit
  if (kind === 'duplicate') return t.duplicateDialog.submit
  if (kind === 'link') return t.linkDialog.submit
  if (kind === 'delete') return t.deleteDialog.submit
  return t.chooseDialog.submit
})
const needsName = computed(() => ['describe', 'derive', 'import', 'duplicate', 'link'].includes(dialog.value?.kind ?? ''))
const canSubmit = computed(() => {
  if (needsName.value && !name.value.trim()) return false
  if (dialog.value?.kind === 'choose') return target.value !== (choosing.value?.designSystem ?? null)
  return true
})

function close(): void {
  s.dialog = null
}

function submit(): void {
  const d = dialog.value
  if (!d || !canSubmit.value) return
  close()
  const label = name.value.trim()
  if (d.kind === 'describe' || d.kind === 'derive') model.add(label, { session: true })
  if (d.kind === 'import') {
    s.unset = s.unset.filter((f) => f !== file.value)
    model.add(label, {})
  }
  if (d.kind === 'duplicate') model.add(label, { copyOf: d.from })
  if (d.kind === 'link') {
    s.unset = s.unset.filter((f) => f !== d.file)
    model.add(label, linkMode.value === 'link' ? { linkedFile: d.file } : {})
  }
  if (d.kind === 'delete' && target.value) model.remove(d.id, target.value)
  if (d.kind === 'choose') model.choose(d.prototype, target.value)
}
</script>

<template>
  <ModalDialog v-if="dialog" :key="dialog.kind" class="modal-dialog form-dialog studio-dialog ds-dialog" aria-labelledby="ds-dialog-title" @close="close">
    <header class="dialog-heading">
      <div class="heading-text">
        <h1 id="ds-dialog-title">{{ title }}</h1>
        <p v-if="subtitle" class="subtitle">{{ subtitle }}</p>
      </div>
      <button type="button" class="button quiet close" :aria-label="app.sessionDialogs.closeDialog" @click="close">
        <AppIcon name="close" />
      </button>
    </header>
    <form @submit.prevent="submit">
      <div class="fields">
        <fieldset v-if="dialog.kind === 'link'" class="group">
          <legend class="visually-hidden">{{ t.linkDialog.title }}</legend>
          <label class="choice"><input v-model="linkMode" type="radio" value="link" autofocus />{{ t.linkDialog.link }}</label>
          <label class="choice"><input v-model="linkMode" type="radio" value="import" />{{ t.linkDialog.import }}</label>
        </fieldset>
        <fieldset v-if="dialog.kind === 'import'" class="group">
          <legend>{{ t.importDialog.file }}</legend>
          <label v-for="(path, i) in s.unset" :key="path" class="choice">
            <input v-model="file" type="radio" :value="path" :autofocus="i === 0" /><code>{{ path }}</code>
          </label>
          <button type="button" class="button quiet other" @click="model.write('Dateiauswahl', 'nativer Dialog')">
            {{ t.importDialog.other }}
          </button>
        </fieldset>
        <label v-if="needsName" class="field">
          <span>{{ t.newSession.name }}</span>
          <input v-model="name" type="text" :autofocus="dialog.kind !== 'link' && dialog.kind !== 'import'" />
        </label>
        <label v-if="dialog.kind === 'describe'" class="field">
          <span>{{ t.newSession.description }}</span>
          <textarea v-model="description" rows="3"></textarea>
        </label>
        <label v-if="dialog.kind === 'describe' || dialog.kind === 'derive'" class="field">
          <span>{{ t.newSession.place }}</span>
          <select v-model="place">
            <option value="window">{{ t.newSession.windowFolder }}</option>
            <option value="worktree">{{ t.newSession.newWorktree }}</option>
          </select>
        </label>
        <label v-if="dialog.kind === 'describe' || dialog.kind === 'derive'" class="field">
          <span class="label-row">
            {{ t.newSession.request }}
            <small v-if="requestEdited">{{ t.newSession.requestEdited }}</small>
          </span>
          <textarea v-model="request" rows="7" class="request" @input="requestEdited = true"></textarea>
        </label>
        <template v-if="deleting">
          <dl class="facts">
            <dt>{{ t.deleteDialog.folder }}</dt>
            <dd class="mono">{{ deleting.linkedFile ? deleting.folder : deleting.folder + '/' }}</dd>
            <dt>{{ t.deleteDialog.session }}</dt>
            <dd :class="statusClass(deleting.session?.status)">
              <span v-if="deleting.session" class="status-label">
                <span class="status-dot" aria-hidden="true"></span>{{ deleting.session.title }} · {{ sessionStatusWord(deleting.session.status) }}
              </span>
              <span v-else>{{ t.rowState.noSession }}</span>
            </dd>
          </dl>
          <template v-if="affected.length">
            <label class="field">
              <span>{{ t.deleteDialog.move(affected.length) }}</span>
              <select v-model="target" autofocus>
                <option v-for="x in others" :key="x.id" :value="x.id">{{ x.name }}{{ s.defaultId === x.id ? t.idea.defaultSuffix : '' }}</option>
              </select>
            </label>
            <ul class="affected">
              <li v-for="p in affected" :key="p.id">{{ p.name }}</li>
            </ul>
          </template>
        </template>
        <fieldset v-if="dialog.kind === 'choose'" class="group choose-list">
          <legend class="visually-hidden">{{ t.chooseDialog.title }}</legend>
          <label v-for="x in model.sortedSystems()" :key="x.id" class="choice">
            <input v-model="target" type="radio" :value="x.id" :autofocus="target === x.id" />
            <span class="choice-name">{{ x.name }}</span>
            <small v-if="s.defaultId === x.id">{{ t.isDefault }}</small>
            <small v-if="choosing?.designSystem === x.id">{{ t.chooseDialog.current }}</small>
          </label>
          <label class="choice">
            <input v-model="target" type="radio" :value="null" :autofocus="target === null" />
            <span class="choice-name">{{ t.bar.none }}</span>
            <small v-if="choosing && !choosing.designSystem">{{ t.chooseDialog.current }}</small>
          </label>
        </fieldset>
      </div>
      <div class="dialog-actions">
        <button type="button" class="button" @click="close">{{ t.newSession.cancel }}</button>
        <button type="submit" class="button" :class="dialog.kind === 'delete' ? 'danger' : 'primary'" :disabled="!canSubmit">
          {{ submitLabel }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
.field {
  display: grid;
  gap: 4px;
}

.field > span,
legend {
  color: var(--muted);
  font-size: var(--text-s);
}

.label-row {
  display: flex;
  gap: 8px;
  align-items: baseline;
}

.label-row small {
  color: var(--text);
  font-size: var(--text-s);
}

.field textarea {
  width: 100%;
  box-sizing: border-box;
}

.request {
  font-family: var(--mono);
  font-size: var(--text-s);
}

.group {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  border: 0;
}

.choose-list {
  max-height: 320px;
  overflow: auto;
}

.choice {
  display: flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
}

.choice-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.choice small {
  flex: none;
  color: var(--muted);
  font-size: var(--text-s);
}

.other {
  justify-self: start;
  padding-inline: 4px;
}

.facts {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 6px 12px;
  margin: 0;
}

.facts dt {
  color: var(--muted);
  font-size: var(--text-s);
}

.facts dd {
  min-width: 0;
  margin: 0;
  overflow-wrap: anywhere;
}

.mono {
  font-family: var(--mono);
  font-size: var(--text-s);
}

.affected {
  margin: 0;
  padding-left: 18px;
  color: var(--muted);
}
</style>
