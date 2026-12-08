<script setup lang="ts">
/**
 * Reiter „Vorlagen“ in „Workflow konfigurieren“
 * (.scratch/session-templates/issues/06-reiter-vorlagen.md): links die Liste
 * der Vorlagen mit Herkunft und Standard, rechts der Entwurf der gewählten.
 * Gespeichert wird je Vorlage in ihre Datei, erst auf „Vorlage speichern“
 * (Knopf im Fuß des Dialogs oder Strg/Cmd+Enter), nur über den gelesenen Stand:
 * Hat sich die Datei außerhalb geändert, sagt der Reiter es und lässt wählen.
 *
 * Gibt es noch keine Datei, stehen die eingebauten Vorgaben in der Liste;
 * „Vorlagen anlegen …“ legt sie als Dateien an, und eine einzelne bearbeitet
 * zu speichern legt nur sie an. Regeln ohne Vue stehen in template-form.ts.
 */
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch } from 'vue'
import {
  MAX_TEMPLATE_DESCRIPTION,
  MAX_TEMPLATE_NAME,
  MAX_TEMPLATE_PROMPT,
  REPO_TEMPLATES_PATH,
  templateEntries,
  templateFileName,
  type SeedEntry,
  type SessionTemplate,
  type TemplateDeleteResult,
  type TemplateEntry,
  type TemplateFileOrigin,
  type TemplateWriteResult
} from '../../../../shared/workflow/templates'
import { useMessages } from '../../i18n'
import { useTerminalsStore } from '../../stores/terminals'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import ConfigCodeText from './ConfigCodeText.vue'
import {
  draftDirty,
  draftOf,
  draftProblem,
  entryState,
  entryStateText,
  listsReaction,
  makeDefault,
  runSave,
  savePlan,
  seedQuestionEntries,
  takenIds,
  templateKey,
  templateList,
  toggleEntry,
  uniqueTemplateId,
  type SeedChoice,
  type TemplateDraft
} from './template-form'
import TemplateEntryRow from './TemplateEntryRow.vue'
import TemplateFileRow from './TemplateFileRow.vue'
import TemplateInvalidFiles from './TemplateInvalidFiles.vue'
import TemplateList from './TemplateList.vue'
import TemplateSeedSection from './TemplateSeedSection.vue'
import TemplateTargetField from './TemplateTargetField.vue'

const workflow = useWorkflowStore()
const terminals = useTerminalsStore()
const t = useMessages()
const words = computed(() => t.value.workflow.templates.manage)

/** Wohin eine neue Vorlage gespeichert wird, solange niemand anders wählt. */
const NEW_ORIGIN: TemplateFileOrigin = 'local'

const lists = computed(() => workflow.templateLists)
const builtin = computed(() => workflow.builtinTemplates)
const items = computed(() => templateList(lists.value, builtin.value))
const hasFiles = computed(() => lists.value.repo.length + lists.value.local.length > 0)

/* Der Entwurf: woher er kam (`undefined` = neu), der Stand beim Öffnen und die Eingaben. */
const selected = ref<string>()
const source = shallowRef<SessionTemplate>()
const base = shallowRef<TemplateDraft>()
const draft = shallowRef<TemplateDraft>()
const busy = ref(false)
const failure = ref<string>()
const notice = ref<string>()
/** `save`: Speichern traf einen anderen Stand; `outside`: Die Datei änderte sich, während der Entwurf geändert ist. */
const conflict = ref<'save' | 'outside'>()
const confirmingRemove = ref(false)
/** Die Einstiege, die ohne die Vorgaben als Dateien ihre Vorgaben verlören: Die Frage vor dem ersten Speichern ist offen. */
const seedAsk = ref<TemplateEntry[]>()
/** Was nach „Verwerfen“ geschieht: eine andere Vorlage öffnen oder eine neue anlegen. */
const pending = shallowRef<() => void>()

const isNew = computed(() => !source.value)
const isBuiltin = computed(() => source.value?.origin === 'builtin')
const dirty = computed(() => !!draft.value && !!base.value && draftDirty(draft.value, base.value))
const problem = computed(() => (draft.value ? draftProblem(draft.value) : undefined))
/** Neu und Vorgaben lassen sich auch unverändert speichern: Das legt die Datei an. */
const canSave = computed(() => !!draft.value && !problem.value && !busy.value && (dirty.value || isNew.value || isBuiltin.value))
const blocker = computed(() => (problem.value === 'name' ? words.value.blockedName : problem.value === 'prompt' ? words.value.blockedPrompt : undefined))
/** Es gibt die Datei schon (nicht neu, keine Vorgabe): Sie lässt sich löschen. */
const removable = computed(() => !isNew.value && !isBuiltin.value)
/** Der Name in der Rückfrage vor dem Löschen: wie die Datei heißt, nicht der geänderte Entwurf. */
const removeName = computed(() => (source.value ?? draft.value)?.name ?? '')
/** Unter der Liste: Es gibt Dateien, und daneben gelten noch Vorgaben. */
const builtinRest = computed(() => hasFiles.value && items.value.some(({ template }) => template.origin === 'builtin'))

function clearMessages(): void {
  failure.value = undefined
  notice.value = undefined
  conflict.value = undefined
  confirmingRemove.value = false
  seedAsk.value = undefined
  pending.value = undefined
}

/** Öffnet eine Vorlage (oder ohne Vorlage einen neuen Entwurf). */
function open(template: SessionTemplate | undefined): void {
  let next: TemplateDraft
  if (template) {
    next = draftOf(template, NEW_ORIGIN)
    // Eine Vorgabe, deren ID schon eine Datei trägt, bekommt eine freie.
    if (template.origin === 'builtin' && takenIds(lists.value).has(next.id)) next = { ...next, id: uniqueTemplateId(next.name, takenIds(lists.value)) }
  } else {
    const name = words.value.newName
    next = { id: uniqueTemplateId(name, takenIds(lists.value)), origin: NEW_ORIGIN, name, description: '', entries: ['ticket'], defaults: [], prompt: '' }
  }
  source.value = template
  base.value = next
  draft.value = next
  selected.value = template ? templateKey(template) : 'new'
}

const nameInput = useTemplateRef('nameInput')

/** Neue Vorlage: gleich ins Namensfeld, die ID folgt beim Tippen. */
function openNew(): void {
  open(undefined)
  void nextTick(() => nameInput.value?.select())
}

/** Erst fragen, wenn der Entwurf geändert ist. Die schon offene Vorlage bleibt einfach offen. */
function request(action: () => void, key?: string): void {
  if (busy.value || (key !== undefined && key === selected.value)) return
  if (dirty.value) {
    pending.value = action
    return
  }
  clearMessages()
  action()
}

function discardAndGo(): void {
  const action = pending.value
  clearMessages()
  action?.()
}

/** Klick in der Liste: die Vorlage öffnen, nach Rückfrage, wenn der Entwurf geändert ist. */
function choose(template: SessionTemplate): void {
  request(() => open(template), templateKey(template))
}

function edit(next: TemplateDraft): void {
  draft.value = next
  notice.value = undefined
  seedAsk.value = undefined
}

function setName(name: string): void {
  if (!draft.value) return
  // Die ID folgt dem Namen nur, solange es die Datei noch nicht gibt; danach bleibt der Dateiname.
  const id = isNew.value ? uniqueTemplateId(name, takenIds(lists.value)) : draft.value.id
  edit({ ...draft.value, name, id })
}

/** Zielspalte (TemplateTargetField.vue): `undefined` heißt „wie in der Konfiguration“. */
function setTarget(value: string | undefined): void {
  if (!draft.value) return
  const { target: _old, ...rest } = draft.value
  edit(value === undefined ? rest : { ...rest, target: value })
}

const entryName = (entry: TemplateEntry): string => words.value.entryNames[entry]

function setOrigin(value: string): void {
  if (draft.value) edit({ ...draft.value, origin: value === 'repo' ? 'repo' : 'local' })
}

/** Je Einstieg eine Zeile: angeboten?, was dort Standard ist, und ob „Zum Standard machen“ geht. */
const entryRows = computed(() => {
  const current = draft.value
  if (!current) return []
  return templateEntries.map((entry) => {
    const state = entryState(current, entry, lists.value, source.value, builtin.value)
    const text = entryStateText(state, words.value)
    return { entry, on: current.entries.includes(entry), standard: state.kind === 'default', text, canMake: state.kind === 'implicit' || state.kind === 'other' }
  })
})

function filePath(origin: TemplateFileOrigin, id: string): string {
  return origin === 'repo' ? `${REPO_TEMPLATES_PATH}/${templateFileName(id)}` : t.value.workflow.templates.picker.localPath(templateFileName(id))
}

/** Die Repo-Vorlage, die die gewählte lokale verdeckt, oder umgekehrt. */
const shadowNote = computed(() => {
  const current = draft.value
  if (!current || isNew.value || isBuiltin.value) return undefined
  if (current.origin === 'local' && lists.value.repo.some(({ id }) => id === current.id)) return words.value.shadowingNote
  if (current.origin === 'repo' && lists.value.local.some(({ id }) => id === current.id)) return words.value.shadowedNote
  return undefined
})
/** Die leisen Hinweise über dem Editor: eine Vorgabe, eine verdeckte oder verdeckende Vorlage. */
const quietNotes = computed(() => [isBuiltin.value ? words.value.builtinNote : undefined, shadowNote.value].filter((note): note is string => !!note))

/* Die Hinweise mit Rückfrage über dem Editor. */
const discardQuestion = computed(() => words.value.discardQuestion(base.value?.name ?? ''))
const conflictText = computed(() => (conflict.value === 'save' ? words.value.changed : words.value.outside))
const cannotOverwrite = computed(() => busy.value || !!problem.value)
const seedAskText = computed(() =>
  words.value.seedAsk((seedAsk.value ?? []).map(entryName).join(', '), draft.value?.origin === 'repo' ? words.value.seedAskRepo : words.value.seedAskLocal))
/** Die neue Vorlage in der Liste, solange sie offen ist. */
const newItem = computed(() =>
  selected.value === 'new' && draft.value ? { name: draft.value.name || words.value.newName, origin: draft.value.origin } : undefined)

function reasonOf(result: TemplateWriteResult | TemplateDeleteResult): string {
  switch (result.kind) {
    case 'changed': return words.value.changed
    case 'exists': return words.value.exists
    case 'refused': return words.value.refused
    case 'failed': return words.value.failed(result.message)
    default: return ''
  }
}

/**
 * Speichern nach `savePlan` mit `runSave`; sagt, was nicht gelang. Gibt es noch
 * keine Datei-Vorlage, fragt es zuerst (`seedQuestionEntries`): „Ja“ legt nach
 * der Vorlage die Vorgaben am selben Ort an, „Nein“ nur die Vorlage.
 */
async function save(choice?: SeedChoice): Promise<void> {
  const current = draft.value
  if (!current || !canSave.value) return
  if (choice === undefined) {
    const lost = seedQuestionEntries(current, lists.value, builtin.value)
    if (lost.length) {
      seedAsk.value = lost
      failure.value = undefined
      notice.value = undefined
      return
    }
  }
  seedAsk.value = undefined
  busy.value = true
  failure.value = undefined
  notice.value = undefined
  try {
    const { outcome, seeded } = await runSave(savePlan(current, source.value, lists.value), {
      write: (origin, id, content, hash) => workflow.saveTemplate(origin, id, content, hash),
      remove: (origin, id, hash) => workflow.deleteTemplate(origin, id, hash)
    }, choice, () => workflow.seedTemplates(current.origin))
    // Die Vorlage selbst ist nicht geschrieben; der Entwurf bleibt.
    if (outcome.kind === 'conflict') return void (conflict.value = 'save')
    if (outcome.kind === 'refused') return void (failure.value = reasonOf(outcome.failure.result))
    const saved = outcome.template
    const next = draftOf(saved, NEW_ORIGIN)
    source.value = saved
    base.value = next
    draft.value = next
    selected.value = templateKey(saved)
    conflict.value = undefined
    if (outcome.failures.length) {
      failure.value = outcome.failures.map(({ step, result }) => words.value.partial(step.id, reasonOf(result))).join(' ')
      return
    }
    let text = words.value.saved(saved.name)
    if (seeded.ran && seeded.result.ok) {
      const created = seeded.result.entries.filter(({ action }) => action === 'create').length
      text = `${text} ${words.value.seedDone(created, seeded.result.entries.length - created)}`
    } else if (seeded.ran && !seeded.result.ok) {
      failure.value = `${text} ${words.value.seedFailed(seeded.result.message)}`
      return
    }
    notice.value = text
    terminals.showNotice(text)
  } finally {
    busy.value = false
  }
}

/** Die Datei in ihrem jetzigen Stand, oder `undefined`, wenn es sie nicht mehr gibt. */
function currentFile(): SessionTemplate | undefined {
  const from = source.value
  if (!from || from.origin === 'builtin') return undefined
  return lists.value[from.origin].find(({ id }) => id === from.id)
}

/** „Neu laden“: der Stand der Datei; die Eingaben sind verworfen. */
function reload(): void {
  const current = currentFile()
  clearMessages()
  if (current) open(current)
  else openFirst()
}

/** „Überschreiben“: Der Entwurf gilt als Änderung am jetzigen Stand und wird gleich gespeichert. */
function overwrite(): void {
  const current = currentFile()
  conflict.value = undefined
  if (current) {
    source.value = current
  } else if (source.value && draft.value) {
    // Verschwunden: Speichern legt sie wieder an.
    source.value = undefined
  }
  void save()
}

async function remove(): Promise<void> {
  const from = source.value
  if (!from || from.origin === 'builtin' || busy.value) return
  busy.value = true
  failure.value = undefined
  try {
    const result = await workflow.deleteTemplate(from.origin, from.id, from.hash)
    if (result.kind === 'changed') {
      confirmingRemove.value = false
      conflict.value = 'save'
      return
    }
    if (result.kind !== 'deleted' && result.kind !== 'missing') {
      failure.value = reasonOf(result)
      return
    }
    clearMessages()
    notice.value = words.value.removed(from.name)
    terminals.showNotice(words.value.removed(from.name))
    source.value = undefined
    base.value = undefined
    draft.value = undefined
    selected.value = undefined
  } finally {
    busy.value = false
  }
}

function openFirst(): void {
  const first = items.value[0]?.template
  if (first) open(first)
  else {
    source.value = undefined
    base.value = undefined
    draft.value = undefined
    selected.value = undefined
  }
}

/*
 * Ein neuer Stand der Dateien (auch nach eigenem Schreiben; `templatesChanged`
 * kommt mitunter mehrfach mit gleichem Inhalt): gleiches Kennzeichen, nichts
 * zu tun; ein unveränderter Entwurf lädt still neu; ein geänderter bleibt,
 * und der Reiter sagt es.
 */
watch(lists, () => {
  const reaction = listsReaction(source.value, selected.value, dirty.value, lists.value, items.value)
  if (reaction.kind === 'openFirst') openFirst()
  else if (reaction.kind === 'open') open(reaction.template)
  else if (reaction.kind === 'source') source.value = reaction.template
  else if (reaction.kind === 'conflict') conflict.value ??= 'outside'
}, { immediate: true })

/* Ohne Datei-Vorlagen: die Vorgaben als Dateien anlegen, erst mit Vorschau. */
const seedChoosing = ref(false)
const seedPlan = shallowRef<{ origin: TemplateFileOrigin; entries: SeedEntry[] }>()

async function planSeed(origin: TemplateFileOrigin): Promise<void> {
  busy.value = true
  failure.value = undefined
  try {
    const result = await workflow.planTemplates(origin)
    if (!result.ok) failure.value = words.value.seedFailed(result.message)
    else seedPlan.value = { origin, entries: result.entries }
  } finally {
    busy.value = false
  }
}

async function seed(): Promise<void> {
  const plan = seedPlan.value
  if (!plan) return
  busy.value = true
  failure.value = undefined
  try {
    const result = await workflow.seedTemplates(plan.origin)
    if (!result.ok) {
      failure.value = words.value.seedFailed(result.message)
      return
    }
    const created = result.entries.filter(({ action }) => action === 'create').length
    notice.value = words.value.seedDone(created, result.entries.length - created)
    seedPlan.value = undefined
    seedChoosing.value = false
  } finally {
    busy.value = false
  }
}

defineExpose({ save: () => save(), dirty, canSave, blocker, busy, builtin: isBuiltin })
</script>

<template>
  <div class="config-templates">
    <p class="templates-intro">{{ words.intro }}</p>

    <!-- Nur Vorgaben: anlegen als Dateien, erst wählen, dann die Vorschau. -->
    <TemplateSeedSection
      v-if="!hasFiles"
      :busy="busy"
      :choosing="seedChoosing"
      :plan="seedPlan"
      @choose="seedChoosing = $event"
      @plan="planSeed"
      @cancel="seedPlan = undefined; seedChoosing = false"
      @seed="seed"
    />

    <div class="templates-body">
      <!-- Liste: ein Knopf je Vorlage, mit Herkunft und Standard. -->
      <div class="list-side">
        <h2 id="templates-list-heading" class="visually-hidden">{{ words.list }}</h2>
        <TemplateList :items="items" :selected="selected" :new-item="newItem" @choose="choose" />
        <p v-if="builtinRest" class="list-note">{{ words.builtinRest }}</p>
        <button type="button" class="button add" :disabled="busy" @click="request(openNew)"><AppIcon name="plus" /> {{ words.add }}</button>

        <TemplateInvalidFiles v-if="lists.invalid.length" :files="lists.invalid" />
      </div>

      <!-- Editor der gewählten Vorlage. -->
      <div class="editor">
        <div v-if="pending" class="note" role="alert">
          <span>{{ discardQuestion }}</span>
          <span class="note-actions">
            <button type="button" class="button quiet" @click="pending = undefined">{{ t.workflow.config.keepEditing }}</button>
            <button type="button" class="button danger" @click="discardAndGo">{{ t.workflow.config.discard }}</button>
          </span>
        </div>
        <div v-if="conflict" class="note" role="alert">
          <span>{{ conflictText }}</span>
          <span class="note-actions">
            <button type="button" class="button quiet" :disabled="busy" @click="reload">{{ words.reload }}</button>
            <button type="button" class="button" :disabled="cannotOverwrite" @click="overwrite">{{ words.overwrite }}</button>
          </span>
        </div>
        <div v-if="seedAsk" class="note" role="alert" aria-labelledby="templates-seed-ask">
          <span id="templates-seed-ask">{{ seedAskText }}</span>
          <span class="note-actions">
            <button type="button" class="button quiet" :disabled="busy" @click="seedAsk = undefined">{{ words.seedAskCancel }}</button>
            <button type="button" class="button" :disabled="busy" @click="save('no')">{{ words.seedAskNo }}</button>
            <button type="button" class="button primary" :disabled="busy" @click="save('yes')">{{ words.seedAskYes }}</button>
          </span>
        </div>
        <p v-if="failure" class="error" role="alert">{{ failure }}</p>
        <p v-else-if="notice" class="saved-note" role="status">{{ notice }}</p>

        <p v-if="!draft" class="none">{{ words.none }}</p>
        <template v-else>
          <p v-for="note in quietNotes" :key="note" class="note quiet">{{ note }}</p>

          <label class="field">
            <span class="caption">{{ words.name }}</span>
            <input
              ref="nameInput"
              :value="draft.name"
              type="text"
              :maxlength="MAX_TEMPLATE_NAME"
              required
              :aria-invalid="problem === 'name'"
              @input="setName(($event.target as HTMLInputElement).value)"
            />
          </label>
          <label class="field">
            <span class="caption">{{ words.description }} <small>{{ words.descriptionHint }}</small></span>
            <input
              :value="draft.description"
              type="text"
              :maxlength="MAX_TEMPLATE_DESCRIPTION"
              @input="edit({ ...draft, description: ($event.target as HTMLInputElement).value })"
            />
          </label>

          <fieldset class="field entries">
            <legend class="caption">{{ words.entries }}</legend>
            <TemplateEntryRow
              v-for="row in entryRows"
              :key="row.entry"
              :row="row"
              @toggle="edit(toggleEntry(draft, row.entry, $event))"
              @make-default="edit(makeDefault(draft, row.entry))"
            />
          </fieldset>

          <div class="pair">
            <TemplateTargetField :target="draft.target" @change="setTarget" />
            <label class="field">
              <span class="caption">{{ words.storage }}</span>
              <select :value="draft.origin" @change="setOrigin(($event.target as HTMLSelectElement).value)">
                <option value="repo">{{ words.storageRepo }}</option>
                <option value="local">{{ words.storageLocal }}</option>
              </select>
            </label>
          </div>

          <div class="field">
            <label class="caption" for="template-prompt">{{ words.prompt }}</label>
            <textarea
              id="template-prompt"
              class="prompt"
              :value="draft.prompt"
              rows="9"
              :maxlength="MAX_TEMPLATE_PROMPT"
              spellcheck="false"
              required
              :aria-invalid="problem === 'prompt'"
              aria-describedby="template-prompt-hint"
              @input="edit({ ...draft, prompt: ($event.target as HTMLTextAreaElement).value })"
            ></textarea>
            <small id="template-prompt-hint" class="prompt-hint">
              <ConfigCodeText v-slot="{ text }" :text="words.promptHint"><code>{{ text }}</code></ConfigCodeText>
            </small>
          </div>

          <TemplateFileRow
            :path="filePath(draft.origin, draft.id)"
            :removable="removable"
            :name="removeName"
            :confirming="confirmingRemove"
            :busy="busy"
            @confirm="confirmingRemove = $event"
            @remove="remove"
          />
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.config-templates {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  padding: 16px;
}

.templates-intro {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.5;
}

/* Liste links, Editor rechts; schmal untereinander. */
.templates-body {
  container-type: inline-size;
  display: grid;
  grid-template-columns: minmax(180px, 230px) minmax(0, 1fr);
  gap: 16px;
}

@container (max-width: 599px) {
  .templates-body {
    grid-template-columns: minmax(0, 1fr);
  }
}

.list-side {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.list-note {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.5;
}

.add {
  align-self: flex-start;
}

.editor {
  display: flex;
  flex-direction: column;
  gap: 11px;
  min-width: 0;
}

.none {
  margin: 0;
  color: var(--muted);
}

/* Hinweise: Fläche eine Stufe tiefer, wie im Dialog „Neues Feature“; keine Statusfarbe. */
.note {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: 0;
  padding: 8px 12px;
  font-size: var(--text-s);
  line-height: 1.5;
  background: var(--inset);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

.note.quiet {
  color: var(--muted);
  border-color: var(--line);
}

.note-actions {
  display: flex;
  gap: 8px;
}

.saved-note {
  margin: 0;
  font-size: var(--text-s);
}

.entries {
  margin: 0;
  padding: 0;
  border: 0;
}

.entries legend {
  margin-bottom: 4px;
  padding: 0;
}

.pair {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 11px 12px;
}

textarea.prompt {
  font-family: var(--mono);
  font-size: var(--text-m);
  line-height: 1.5;
}

small.prompt-hint {
  line-height: 1.8;
}

.prompt-hint code {
  padding: 0 4px;
  color: var(--text);
  font-size: var(--text-s);
  white-space: nowrap;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
}
</style>
