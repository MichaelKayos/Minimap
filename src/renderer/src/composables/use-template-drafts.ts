import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import {
  templateEntries,
  type SessionTemplate,
  type TemplateDeleteResult,
  type TemplateEntry,
  type TemplateFileOrigin,
  type TemplateWriteResult
} from '../../../shared/workflow/templates'
import { useMessages } from './use-i18n'
import { useTemplateSeed } from './use-template-seed'
import { useNoticesStore } from '../stores/notices'
import { useWorkflowTemplatesStore } from '../stores/workflow-templates'
import {
  draftDirty,
  draftOf,
  draftProblem,
  entryState,
  listsReaction,
  runSave,
  savePlan,
  seedQuestionEntries,
  templateKey,
  templateList,
  type SeedChoice,
  type TemplateDraft
} from '../workflow/template-form'
import { filePathOf } from '../workflow/template-picker'
import {
  canSaveDraft,
  draftToOpen,
  entryRowOf,
  NEW_ORIGIN,
  newDraft,
  originOf,
  reasonOf as reasonKindOf,
  renamed,
  seedCounts,
  shadowKind,
  withTarget
} from '../workflow/template-tab'

/**
 * Der Zustand des Reiters „Vorlagen“ (ConfigTemplatesTab.vue): die Liste, der
 * Entwurf der gewählten Vorlage und was Speichern, Löschen und ein neuer Stand
 * der Dateien mit ihm tun. `focusName`: Eine neue Vorlage beginnt im Namensfeld.
 */
export function useTemplateDrafts(focusName: () => void) {
  const workflowTemplates = useWorkflowTemplatesStore()
  const notices = useNoticesStore()
  const t = useMessages()
  const words = computed(() => t.value.workflow.templates.manage)

  const lists = computed(() => workflowTemplates.templateLists)
  const builtin = computed(() => workflowTemplates.builtinTemplates)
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
  const canSave = computed(() =>
    canSaveDraft({
      hasDraft: !!draft.value,
      problem: problem.value,
      busy: busy.value,
      dirty: dirty.value,
      isNew: isNew.value,
      isBuiltin: isBuiltin.value
    })
  )
  const blocker = computed(() =>
    problem.value === 'name'
      ? words.value.blockedName
      : problem.value === 'prompt'
        ? words.value.blockedPrompt
        : undefined
  )
  /** Es gibt die Datei schon (nicht neu, keine Vorgabe): Sie lässt sich löschen. */
  const removable = computed(() => !isNew.value && !isBuiltin.value)
  /** Der Name in der Rückfrage vor dem Löschen: wie die Datei heißt, nicht der geänderte Entwurf. */
  const removeName = computed(() => (source.value ?? draft.value)?.name ?? '')
  /** Unter der Liste: Es gibt Dateien, und daneben gelten noch Vorgaben. */
  const builtinRest = computed(
    () => hasFiles.value && items.value.some(({ template }) => template.origin === 'builtin')
  )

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
    // Eine Vorgabe, deren ID schon eine Datei trägt, bekommt eine freie.
    const next = template ? draftToOpen(template, lists.value) : newDraft(words.value.newName, lists.value)
    source.value = template
    base.value = next
    draft.value = next
    selected.value = template ? templateKey(template) : 'new'
  }

  /** Neue Vorlage: gleich ins Namensfeld, die ID folgt beim Tippen. */
  function openNew(): void {
    open(undefined)
    void nextTick(focusName)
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
    edit(renamed(draft.value, name, isNew.value, lists.value))
  }

  /** Zielspalte (TemplateTargetField.vue, `withTarget`): `WORKFLOW_TARGET` heißt „wie in der Konfiguration“. */
  function setTarget(value: string): void {
    if (draft.value) edit(withTarget(draft.value, value))
  }

  const entryName = (entry: TemplateEntry): string => words.value.entryNames[entry]

  function setOrigin(value: string): void {
    if (draft.value) edit({ ...draft.value, origin: originOf(value) })
  }

  /** Je Einstieg eine Zeile: angeboten?, was dort Standard ist, und ob „Zum Standard machen“ geht. */
  const entryRows = computed(() => {
    const current = draft.value
    if (!current) return []
    return templateEntries.map((entry) => {
      return {
        entry,
        on: current.entries.includes(entry),
        ...entryRowOf(entryState(current, entry, lists.value, source.value, builtin.value), words.value)
      }
    })
  })

  const filePath = (origin: TemplateFileOrigin, id: string): string =>
    filePathOf(origin, id, t.value.workflow.templates.picker.localPath)

  /** Die Repo-Vorlage, die die gewählte lokale verdeckt, oder umgekehrt. */
  const shadowNote = computed(() => {
    const kind = shadowKind(draft.value, lists.value, isNew.value, isBuiltin.value)
    return kind === 'shadowing' ? words.value.shadowingNote : kind === 'shadowed' ? words.value.shadowedNote : undefined
  })
  /** Die leisen Hinweise über dem Editor: eine Vorgabe, eine verdeckte oder verdeckende Vorlage. */
  const quietNotes = computed(() =>
    [isBuiltin.value ? words.value.builtinNote : undefined, shadowNote.value].filter((note): note is string => !!note)
  )

  /* Die Hinweise mit Rückfrage über dem Editor. */
  const discardQuestion = computed(() => words.value.discardQuestion(base.value?.name ?? ''))
  const conflictText = computed(() => (conflict.value === 'save' ? words.value.changed : words.value.outside))
  const cannotOverwrite = computed(() => busy.value || !!problem.value)
  const seedAskText = computed(() =>
    words.value.seedAsk(
      (seedAsk.value ?? []).map(entryName).join(', '),
      draft.value?.origin === 'repo' ? words.value.seedAskRepo : words.value.seedAskLocal
    )
  )
  /** Die neue Vorlage in der Liste, solange sie offen ist. */
  const newItem = computed(() =>
    selected.value === 'new' && draft.value
      ? { name: draft.value.name || words.value.newName, origin: draft.value.origin }
      : undefined
  )

  function reasonOf(result: TemplateWriteResult | TemplateDeleteResult): string {
    const reason = reasonKindOf(result)
    switch (reason.kind) {
      case 'changed':
        return words.value.changed
      case 'exists':
        return words.value.exists
      case 'refused':
        return words.value.refused
      case 'failed':
        return words.value.failed(reason.message)
      case 'none':
        return ''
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
      const { outcome, seeded } = await runSave(
        savePlan(current, source.value, lists.value),
        {
          write: (origin, id, content, hash) => workflowTemplates.saveTemplate(origin, id, content, hash),
          remove: (origin, id, hash) => workflowTemplates.deleteTemplate(origin, id, hash)
        },
        choice,
        () => workflowTemplates.seedTemplates(current.origin)
      )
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
        failure.value = outcome.failures
          .map(({ step, result }) => words.value.partial(step.id, reasonOf(result)))
          .join(' ')
        return
      }
      let text = words.value.saved(saved.name)
      if (seeded.ran && seeded.result.ok) {
        const { created, skipped } = seedCounts(seeded.result.entries)
        text = `${text} ${words.value.seedDone(created, skipped)}`
      } else if (seeded.ran && !seeded.result.ok) {
        failure.value = `${text} ${words.value.seedFailed(seeded.result.message)}`
        return
      }
      notice.value = text
      notices.showNotice(text)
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
      const result = await workflowTemplates.deleteTemplate(from.origin, from.id, from.hash)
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
      notices.showNotice(words.value.removed(from.name))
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
  watch(
    lists,
    () => {
      const reaction = listsReaction(source.value, selected.value, dirty.value, lists.value, items.value)
      if (reaction.kind === 'openFirst') openFirst()
      else if (reaction.kind === 'open') open(reaction.template)
      else if (reaction.kind === 'source') source.value = reaction.template
      else if (reaction.kind === 'conflict') conflict.value ??= 'outside'
    },
    { immediate: true }
  )

  const { seedChoosing, seedPlan, planSeed, seed } = useTemplateSeed(words, { busy, failure, notice })

  return {
    t,
    words,
    lists,
    items,
    hasFiles,
    selected,
    draft,
    busy,
    failure,
    notice,
    conflict,
    confirmingRemove,
    seedAsk,
    pending,
    isBuiltin,
    dirty,
    problem,
    canSave,
    blocker,
    removable,
    removeName,
    builtinRest,
    request,
    openNew,
    discardAndGo,
    choose,
    edit,
    setName,
    setTarget,
    setOrigin,
    entryRows,
    filePath,
    quietNotes,
    discardQuestion,
    conflictText,
    cannotOverwrite,
    seedAskText,
    newItem,
    save,
    reload,
    overwrite,
    remove,
    seedChoosing,
    seedPlan,
    planSeed,
    seed
  }
}
