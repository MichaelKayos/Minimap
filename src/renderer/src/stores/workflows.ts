import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'
import type {
  ExportRequest,
  ImportRequest,
  LibraryProblem,
  WorkflowDocument,
  WorkflowListing
} from '../../../shared/contract/workflows'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import { api } from '../app/api'

type Outcome = WorkflowDocument | LibraryProblem
interface Conflict {
  base: WorkflowDocument
  local: WorkflowDefinition
  external: Outcome
}

/** Ein Fenster gehört einer Umgebung. Die Bearbeitung bleibt beim Vergleich mit dem neuen Stand unangetastet. */
export const useWorkflowsStore = defineStore('workflows', () => {
  const listing = shallowRef<WorkflowListing>({ items: [], problems: [] })
  const base = shallowRef<WorkflowDocument>()
  const draft = shallowRef<WorkflowDefinition>()
  const conflict = shallowRef<Conflict>()
  const problem = shallowRef<LibraryProblem>()
  const busy = shallowRef(false)
  const dirty = computed(() => draft.value !== base.value?.definition)
  // Nur die Modellfassung. Die Ausführung muss erneut Bindungen und lokale Rechte prüfen.
  const canStart = computed(
    () => !!base.value?.definition.version && !dirty.value && !busy.value && !conflict.value && !problem.value
  )

  function adopt(doc: WorkflowDocument | undefined) {
    base.value = doc
    draft.value = doc?.definition
    problem.value = undefined
    conflict.value = undefined
  }
  function edit(definition: WorkflowDefinition) {
    if (!base.value || base.value.definition.version || definition.id !== base.value.definition.id) return
    draft.value = definition
    if (conflict.value) conflict.value = { ...conflict.value, local: definition }
  }

  function acceptExternal() {
    const external = conflict.value?.external
    if (external && !('reason' in external)) adopt(external)
  }

  async function compare() {
    const before = base.value
    if (!before) return
    const external = await api.workflows.open({ file: before.file })
    if (base.value !== before || !draft.value) return
    if ('reason' in external || external.revision !== before.revision) {
      conflict.value = { base: before, local: draft.value, external }
      problem.value = { reason: 'changed', entry: before.file }
    }
  }

  async function refresh() {
    const found = await api.workflows.list()
    if ('reason' in found) problem.value = found
    else listing.value = found
    await compare()
    return found
  }

  function selectResult(result: WorkflowDocument, local: WorkflowDefinition | undefined): Outcome {
    const newer = draft.value !== local ? draft.value : undefined
    // Eine späte Antwort darf keine zwischenzeitlich bearbeitete andere Datei verdrängen.
    if (newer && (newer.id !== result.definition.id || result.definition.version)) {
      return { reason: 'conflict', entry: base.value?.file ?? '' }
    }
    adopt(result)
    if (newer) edit(newer)
    return result
  }

  async function request(run: () => Promise<Outcome>, select = true, saving = false): Promise<Outcome> {
    if ((dirty.value && !saving) || busy.value || conflict.value)
      return { reason: 'conflict', entry: base.value?.file ?? '' }
    const local = draft.value
    busy.value = true
    try {
      const result = await run()
      if ('reason' in result) {
        problem.value = result
        if (base.value) await compare()
      } else if (select) return selectResult(result, local)
      else problem.value = undefined
      return result
    } finally {
      busy.value = false
    }
  }

  function open(file: string) {
    return request(() => api.workflows.open({ file }))
  }
  function create(file: string, definition: WorkflowDefinition) {
    return request(() => api.workflows.create({ file, definition }))
  }
  function update(
    run: (source: { file: string; revision: string }) => Promise<Outcome>,
    select = true,
    saving = false
  ) {
    const doc = base.value
    if (!doc) return Promise.resolve<Outcome>({ reason: 'missing', entry: '' })
    return request(() => run({ file: doc.file, revision: doc.revision }), select, saving)
  }
  function save() {
    const definition = draft.value
    if (!definition) return Promise.resolve<Outcome>({ reason: 'missing', entry: '' })
    return update((source) => api.workflows.save({ ...source, definition }), true, true)
  }
  function publish(version: string) {
    if (dirty.value) return Promise.resolve<Outcome>({ reason: 'conflict', entry: base.value?.file ?? '' })
    return update((source) => api.workflows.publish({ ...source, version }), false)
  }
  async function remove() {
    const doc = base.value
    if (!doc || busy.value || conflict.value || dirty.value)
      return { reason: 'conflict', entry: doc?.file ?? '' } as const
    busy.value = true
    try {
      const result = await api.workflows.remove({ file: doc.file, revision: doc.revision })
      if ('reason' in result) {
        problem.value = result
        await compare()
      } else if (dirty.value) await compare()
      else adopt(undefined)
      return result
    } finally {
      busy.value = false
    }
  }

  return {
    peek: (file: string) => api.workflows.open({ file }),
    inspect: (text: string) => api.workflows.inspect({ text }),
    exportFile: (input: ExportRequest) => api.workflows.exportFile(input),
    importDraft: (input: ImportRequest) => request(() => api.workflows.importDraft(input)),
    listing,
    base,
    draft,
    dirty,
    conflict,
    problem,
    busy,
    canStart,
    refresh,
    compare,
    edit,
    acceptExternal,
    open,
    create,
    save,
    publish,
    remove,
    discard: () => {
      if (!busy.value) adopt(undefined)
    },
    version: (id: string, version: string) => request(() => api.workflows.version({ id, version })),
    rename: (next: string) => update((source) => api.workflows.rename({ ...source, next })),
    archive: (archived: boolean) => update((source) => api.workflows.archive({ ...source, archived })),
    copy: (next: string, id: string) => update((source) => api.workflows.copy({ ...source, next, id })),
    restore: (next: string, id: string) => update((source) => api.workflows.restore({ ...source, next, id }))
  }
})
