import { computed, onScopeDispose, ref, watch } from 'vue'
import { useMessages } from './use-i18n'
import { useDomEvent } from './use-dom-event'
import { useViewStore } from '../stores/view'
import { useWorkflowsStore } from '../stores/workflows'
import { useEditingStore } from '../stores/editing'
import { useLeaveGuardsStore } from '../stores/leave-guards'
import { useDialogsStore } from '../stores/dialogs'
import { libraryError, libraryTemplates, type LibraryAction } from '../workflows/library'
import { workflowFile } from '../../../shared/workflows/autopilots/library'
import type { WorkflowDocument, LibraryProblem } from '../../../shared/contract/workflows'

function useWorkflowLeave() {
  const guards = useLeaveGuardsStore()
  const editing = useEditingStore()
  const dialogs = useDialogsStore()
  const store = useWorkflowsStore()
  const t = useMessages()
  const protects = () => store.dirty || store.busy
  function ask() {
    if (!store.dirty) return Promise.resolve(!store.busy)
    const l = t.value.workflows.library
    return dialogs.confirm({ title: l.leave, body: store.draft?.name, action: l.discard, destructive: true })
  }
  onScopeDispose(editing.addLeaveCheck(ask))
  onScopeDispose(
    guards.guardPage((next) => {
      if (!protects()) return
      if (next.kind === 'workflows' && next.definition === store.base?.file) return
      return ask()
    }, protects)
  )
}

type Outcome = WorkflowDocument | LibraryProblem
export function useWorkflowLibrary(environment: () => string) {
  const t = useMessages()
  const l = computed(() => t.value.workflows.library)
  const view = useViewStore()
  const store = useWorkflowsStore()
  const target = computed(() => (view.view.kind === 'workflows' ? view.view : undefined))
  const selected = computed(() =>
    store.base && store.base.file === target.value?.definition ? store.draft : undefined
  )
  const action = ref<LibraryAction>()
  const example = ref<string>()
  const error = ref('')
  const pending = ref(false)
  const loading = ref(false)
  const busy = computed(() => pending.value || store.busy)
  const archived = computed(() => selected.value?.settings?.['archived'] === true)
  const frozen = computed(() => !!selected.value?.version || archived.value)
  useWorkflowLeave()

  function go(file?: string) {
    return view.navigate(file ? { type: 'workflows', definition: file } : { type: 'workflows' })
  }
  function show(next: LibraryAction, id?: string) {
    action.value = next
    example.value = id
    error.value = ''
  }
  function close() {
    action.value = undefined
    error.value = ''
    if (target.value?.create) void go()
  }
  function fail(problem: LibraryProblem) {
    error.value = libraryError(problem, l.value)
  }
  async function run(task: () => Promise<void>) {
    if (busy.value) return
    pending.value = true
    error.value = ''
    try {
      await task()
    } catch {
      error.value = l.value.failed
    } finally {
      pending.value = false
    }
  }

  async function load(file?: string) {
    if (!file) {
      store.discard()
      await store.refresh()
      return
    }
    if (store.base?.file !== file) {
      store.discard()
      const doc = await store.open(file)
      if ('reason' in doc) {
        fail(doc)
        return
      }
    }
    await store.refresh()
  }

  let generation = 0
  watch(
    [target, environment],
    async ([next, path], [, before]) => {
      const token = ++generation
      error.value = ''
      action.value = undefined
      if (path !== before) store.discard()
      if (next?.create) show('create')
      loading.value = true
      try {
        await load(next?.definition)
      } catch {
        if (generation === token) error.value = l.value.failed
      } finally {
        if (token === generation) loading.value = false
      }
    },
    { immediate: true }
  )
  useDomEvent('window', 'focus', () => {
    if (!busy.value && !loading.value)
      void run(async () => {
        await store.refresh()
      })
  })

  function menu(file: string) {
    return run(async () => {
      const doc = await store.open(file)
      if ('reason' in doc) fail(doc)
      else show('menu')
    })
  }
  function save() {
    return run(async () => {
      const result = await store.save()
      if ('reason' in result) fail(result)
      else await store.refresh()
    })
  }

  async function named(kind: LibraryAction, name: string, template: string): Promise<Outcome> {
    const file = workflowFile(name)
    if (!file) return { reason: 'outside', entry: name }
    const id = 'workflow-' + crypto.randomUUID()
    if (kind === 'create') {
      const seed = libraryTemplates(l.value).find((d) => d.id === template) ?? { nodes: [], flows: [], lanes: [] }
      return store.create(file, { ...seed, id, name })
    }
    const doc = await duplicateOrRename(kind, file, id)
    if ('reason' in doc || doc.definition.name === name) return doc
    store.edit({ ...doc.definition, name })
    return store.save()
  }

  function duplicateOrRename(kind: LibraryAction, file: string, id: string) {
    if (kind === 'copy') return store.copy(file, id)
    if (kind === 'restore') return store.restore(file, id)
    if (store.base?.file === file) return Promise.resolve(store.base)
    return store.rename(file)
  }

  function submit(name: string, template: string) {
    return run(async () => {
      const kind = action.value
      if (!kind) return
      if (kind === 'remove' || kind === 'archive') {
        const result =
          kind === 'remove' ? await store.remove() : await store.archive(!store.base?.definition.settings?.['archived'])
        if ('reason' in result) {
          fail(result)
          return
        }
        action.value = undefined
        await store.refresh()
        await go()
        return
      }
      const doc = kind === 'publish' ? await store.publish(name) : await named(kind, name, template)
      if ('reason' in doc) {
        fail(doc)
        return
      }
      action.value = undefined
      await go(doc.file)
    })
  }

  return {
    store,
    action,
    example,
    error,
    busy,
    loading,
    selected,
    target,
    archived,
    frozen,
    show,
    close,
    submit,
    go,
    save,
    menu,
    refresh: () =>
      run(async () => {
        await store.refresh()
      }),
    accept: () => {
      store.acceptExternal()
      close()
    }
  }
}
