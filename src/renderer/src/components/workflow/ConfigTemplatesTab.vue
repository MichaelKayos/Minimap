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
import { codeParts } from './config-form'
import {
  draftDirty,
  draftOf,
  draftProblem,
  entryState,
  makeDefault,
  rebase,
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

const workflow = useWorkflowStore()
const terminals = useTerminalsStore()
const t = useMessages()
const words = computed(() => t.value.workflow.templates.manage)
const origins = computed(() => t.value.workflow.templates.picker.origin)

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

/*
 * Zielspalte: drei Zustände in einem Feld. Ohne Wert gilt `sessionTarget` der
 * Konfiguration; der Wert dafür kann keine Spalten-ID sein (nur a-z, 0-9, - und _).
 */
const WORKFLOW_TARGET = '*workflow'
const columns = computed(() => {
  const config = workflow.config
  return config ? config.columns.filter(({ id }) => id !== config.mapping.resolved) : []
})
const workflowTarget = computed(() => {
  const config = workflow.config
  const column = config?.columns.find(({ id }) => id === config.sessionTarget)
  return words.value.targetWorkflow(column ? column.title || column.id : words.value.targetStays)
})
const unknownTarget = computed(() => {
  const target = draft.value?.target
  return target && !columns.value.some(({ id }) => id === target) ? target : undefined
})

function setTarget(value: string): void {
  if (!draft.value) return
  const { target: _old, ...rest } = draft.value
  edit(value === WORKFLOW_TARGET ? rest : { ...rest, target: value })
}

const entryName = (entry: TemplateEntry): string => words.value.entryNames[entry]

/** Je Einstieg eine Zeile: angeboten?, was dort Standard ist, und ob „Zum Standard machen“ geht. */
const entryRows = computed(() => {
  const current = draft.value
  if (!current) return []
  return templateEntries.map((entry) => {
    const state = entryState(current, entry, lists.value, source.value, builtin.value)
    const text = state.kind === 'off' ? words.value.notOffered
      : state.kind === 'default' ? undefined
      : state.kind === 'implicit' ? words.value.implicit
      : state.kind === 'overruled' ? words.value.overruled(state.by.name)
      : state.by ? words.value.otherDefault(state.by.name) : words.value.noDefault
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
  const from = source.value
  if (!from) {
    if (selected.value === undefined) openFirst()
    return
  }
  if (from.origin === 'builtin') {
    if (dirty.value) return
    // Nach „Vorlagen anlegen“: die Datei gleicher ID statt der Vorgabe.
    const file = lists.value.local.find(({ id }) => id === from.id) ?? lists.value.repo.find(({ id }) => id === from.id)
    if (file) open(file)
    else if (!items.value.some(({ template }) => templateKey(template) === selected.value)) openFirst()
    return
  }
  const current = currentFile()
  const next = rebase(from, current, dirty.value)
  if (next === 'keep' && current) source.value = current
  else if (next === 'reload' && current) open(current)
  else if (next === 'gone') openFirst()
  else if (next === 'conflict') conflict.value ??= 'outside'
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

function seedLine(entry: SeedEntry): string {
  return entry.action === 'create' ? words.value.seedCreate : words.value.seedSkip[entry.reason ?? 'failed']
}

const itemEntries = (entries: readonly TemplateEntry[]): string => entries.map(entryName).join(', ')

defineExpose({ save: () => save(), dirty, canSave, blocker, busy, builtin: isBuiltin })
</script>

<template>
  <div class="config-templates">
    <p class="templates-intro">{{ words.intro }}</p>

    <!-- Nur Vorgaben: anlegen als Dateien, erst wählen, dann die Vorschau. -->
    <section v-if="!hasFiles" class="seed" aria-labelledby="templates-seed-heading">
      <p id="templates-seed-heading" class="seed-text">{{ words.builtinOnly }}</p>
      <div v-if="!seedChoosing && !seedPlan">
        <button type="button" class="button" :disabled="busy" @click="seedChoosing = true">{{ words.seed }}</button>
      </div>
      <div v-else-if="!seedPlan" class="seed-choice" role="group" :aria-label="words.seedQuestion">
        <span class="seed-question">{{ words.seedQuestion }}</span>
        <button type="button" class="button" :disabled="busy" @click="planSeed('repo')">{{ words.seedRepo }}</button>
        <button type="button" class="button" :disabled="busy" @click="planSeed('local')">{{ words.seedLocal }}</button>
        <button type="button" class="button quiet" :disabled="busy" @click="seedChoosing = false">{{ words.seedCancel }}</button>
      </div>
      <div v-else class="seed-plan">
        <p class="seed-question">{{ words.seedPlan(seedPlan.origin === 'repo' ? `${REPO_TEMPLATES_PATH}/` : t.workflow.templates.picker.localPath('')) }}</p>
        <ul>
          <li v-for="entry in seedPlan.entries" :key="entry.id" :class="{ skip: entry.action === 'skip' }">
            <code>{{ templateFileName(entry.id) }}</code> <span>{{ seedLine(entry) }}</span>
          </li>
        </ul>
        <div class="seed-actions">
          <button type="button" class="button quiet" :disabled="busy" @click="seedPlan = undefined; seedChoosing = false">{{ words.seedCancel }}</button>
          <button type="button" class="button" :disabled="busy || !seedPlan.entries.some(({ action }) => action === 'create')" @click="seed">{{ words.seedConfirm }}</button>
        </div>
      </div>
    </section>

    <div class="templates-body">
      <!-- Liste: ein Knopf je Vorlage, mit Herkunft und Standard. -->
      <div class="list-side">
        <h2 id="templates-list-heading" class="visually-hidden">{{ words.list }}</h2>
        <ul class="template-list" aria-labelledby="templates-list-heading">
          <li v-for="item in items" :key="templateKey(item.template)">
            <button
              type="button"
              class="template-item"
              :aria-current="selected === templateKey(item.template) || undefined"
              @click="request(() => open(item.template), templateKey(item.template))"
            >
              <span class="item-head">
                <span class="item-name">{{ item.template.name }}</span>
                <span v-if="item.defaultFor.length" class="chip standard" :title="words.defaultFor(itemEntries(item.defaultFor))">{{ words.standard }}</span>
                <span class="chip" :title="t.workflow.templates.picker.originHint[item.template.origin]">{{ origins[item.template.origin] }}</span>
              </span>
              <span class="item-line">
                {{ item.template.entries.length ? itemEntries(item.template.entries) : words.offeredNowhere }}<template v-if="item.shadowed"> · {{ words.shadowed }}</template>
              </span>
            </button>
          </li>
          <li v-if="selected === 'new'">
            <button type="button" class="template-item" aria-current="true">
              <span class="item-head"><span class="item-name">{{ draft?.name || words.newName }}</span><span class="chip">{{ origins[draft?.origin ?? NEW_ORIGIN] }}</span></span>
            </button>
          </li>
        </ul>
        <p v-if="hasFiles && items.some(({ template }) => template.origin === 'builtin')" class="list-note">{{ words.builtinRest }}</p>
        <button type="button" class="button add" :disabled="busy" @click="request(openNew)"><AppIcon name="plus" /> {{ words.add }}</button>

        <section v-if="lists.invalid.length" class="invalid" aria-labelledby="templates-invalid-heading">
          <h3 id="templates-invalid-heading">{{ words.invalid }}</h3>
          <ul>
            <li v-for="file in lists.invalid" :key="`${file.origin}:${file.file}`">
              <code>{{ file.origin === 'repo' ? `${REPO_TEMPLATES_PATH}/${file.file}` : t.workflow.templates.picker.localPath(file.file) }}</code>
            </li>
          </ul>
          <small>{{ words.invalidHint }}</small>
        </section>
      </div>

      <!-- Editor der gewählten Vorlage. -->
      <div class="editor">
        <div v-if="pending" class="note" role="alert">
          <span>{{ words.discardQuestion(base?.name ?? '') }}</span>
          <span class="note-actions">
            <button type="button" class="button quiet" @click="pending = undefined">{{ t.workflow.config.keepEditing }}</button>
            <button type="button" class="button danger" @click="discardAndGo">{{ t.workflow.config.discard }}</button>
          </span>
        </div>
        <div v-if="conflict" class="note" role="alert">
          <span>{{ conflict === 'save' ? words.changed : words.outside }}</span>
          <span class="note-actions">
            <button type="button" class="button quiet" :disabled="busy" @click="reload">{{ words.reload }}</button>
            <button type="button" class="button" :disabled="busy || !!problem" @click="overwrite">{{ words.overwrite }}</button>
          </span>
        </div>
        <div v-if="seedAsk" class="note" role="alert" aria-labelledby="templates-seed-ask">
          <span id="templates-seed-ask">{{ words.seedAsk(seedAsk.map(entryName).join(', '), draft?.origin === 'repo' ? words.seedAskRepo : words.seedAskLocal) }}</span>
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
          <p v-if="isBuiltin" class="note quiet">{{ words.builtinNote }}</p>
          <p v-if="shadowNote" class="note quiet">{{ shadowNote }}</p>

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
            <div v-for="row in entryRows" :key="row.entry" class="entry-row" :class="{ on: row.on }">
              <label class="entry-toggle">
                <input type="checkbox" :checked="row.on" :aria-label="words.offer(entryName(row.entry))" @change="edit(toggleEntry(draft, row.entry, ($event.target as HTMLInputElement).checked))" />
                {{ entryName(row.entry) }}
              </label>
              <span class="entry-state">
                <span v-if="row.standard" class="chip standard">{{ words.standard }}</span>
                <span v-if="row.text" class="muted">{{ row.text }}</span>
                <button
                  v-if="row.canMake"
                  type="button"
                  class="link"
                  :aria-label="words.makeDefaultLabel(entryName(row.entry))"
                  @click="edit(makeDefault(draft, row.entry))"
                >{{ words.makeDefault }}</button>
              </span>
            </div>
          </fieldset>

          <div class="pair">
            <label class="field">
              <span class="caption">{{ words.target }}</span>
              <select :value="draft.target ?? WORKFLOW_TARGET" @change="setTarget(($event.target as HTMLSelectElement).value)">
                <option :value="WORKFLOW_TARGET">{{ workflowTarget }}</option>
                <option value="">{{ words.targetStays }}</option>
                <option v-for="column in columns" :key="column.id" :value="column.id">{{ column.title || column.id }}</option>
                <option v-if="unknownTarget" :value="unknownTarget">{{ words.targetUnknown(unknownTarget) }}</option>
              </select>
            </label>
            <label class="field">
              <span class="caption">{{ words.storage }}</span>
              <select :value="draft.origin" @change="edit({ ...draft, origin: ($event.target as HTMLSelectElement).value === 'repo' ? 'repo' : 'local' })">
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
              <template v-for="(part, index) in codeParts(words.promptHint)" :key="index"><code v-if="part.code">{{ part.text }}</code><template v-else>{{ part.text }}</template></template>
            </small>
          </div>

          <div class="file-row">
            <span class="file">
              <span class="caption">{{ words.file }}</span>
              <code class="path">{{ filePath(draft.origin, draft.id) }}</code>
            </span>
            <template v-if="!isNew && !isBuiltin">
              <span v-if="confirmingRemove" class="remove-confirm" role="alert">
                <span>{{ words.removeQuestion(source?.name ?? draft.name) }}</span>
                <button type="button" class="button quiet" :disabled="busy" @click="confirmingRemove = false">{{ words.keep }}</button>
                <button type="button" class="button danger" :disabled="busy" @click="remove">{{ words.removeConfirm }}</button>
              </span>
              <button v-else type="button" class="button" :disabled="busy" @click="confirmingRemove = true">{{ words.remove }}</button>
            </template>
          </div>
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

/* Vorgaben anlegen: ein ruhiger Kasten über der Liste. */
.seed {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

.seed-text,
.seed-question {
  margin: 0;
  font-size: var(--text-m);
  line-height: 1.5;
}

.seed-choice,
.seed-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.seed-plan ul {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 8px 0;
  padding: 0;
  list-style: none;
  font-size: var(--text-s);
}

.seed-plan li.skip {
  color: var(--muted);
}

.seed-plan code {
  font-family: var(--mono);
}

.seed-actions {
  justify-content: flex-end;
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

.template-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.template-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
  padding: 8px 10px;
  color: var(--text);
  font: inherit;
  text-align: left;
  background: none;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: pointer;
}

.template-item:hover {
  background: var(--hover);
}

.template-item[aria-current='true'] {
  background: var(--selected);
  border-color: var(--line-strong);
}

.item-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;
  min-width: 0;
}

.item-name {
  flex: 1 1 auto;
  min-width: 0;
  font-size: var(--text-m);
  font-weight: 600;
  overflow-wrap: anywhere;
}

.item-line {
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.4;
}

.chip {
  padding: 0 5px;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.5;
  white-space: nowrap;
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
}

.chip.standard {
  color: var(--text);
  border-color: var(--line-strong);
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

.invalid {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.invalid h3 {
  margin: 0;
  font-size: var(--text-s);
  font-weight: 600;
}

.invalid ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

.invalid code {
  font-family: var(--mono);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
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

.entry-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 12px;
  min-height: 32px;
  padding: 2px 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.entry-row + .entry-row {
  margin-top: 4px;
}

.entry-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--text-m);
  cursor: pointer;
}

.entry-row:not(.on) .entry-toggle {
  color: var(--muted);
}

.entry-toggle input {
  width: 16px;
  height: 16px;
  margin: 0;
}

.entry-state {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  font-size: var(--text-s);
}

.muted {
  color: var(--muted);
}

/* „Zum Standard machen“: ein Knopf, der wie ein Verweis aussieht. */
.link {
  padding: 0;
  color: var(--accent);
  font: inherit;
  text-decoration: underline;
  text-underline-offset: 2px;
  background: none;
  border: 0;
  cursor: pointer;
}

.link:hover {
  color: var(--text);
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

.file-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
}

.file {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.remove-confirm {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: var(--text-s);
}
</style>
