import { computed, ref } from 'vue'
import type { ChangeFile } from '../../../shared/sessions/native-changes'
import type { NativeSnapshot } from '../../../shared/sessions/native-session'
import type { api } from '../app/api'
import { forkAction, forkDisabled, forkName, forkTooLong, pendingRestores } from '../sessions/native-fork'
import type { useNativeReviews } from '../stores/native-reviews'
import { createBusy } from './use-busy'
import { useMessages } from './use-i18n'

type Native = typeof api.native
type Opened = Awaited<ReturnType<Native['overview']>>['sessions'][number]

/** Was die Abzweigung liest und schreibt; die Komponente reicht API, Stores und `close` herein. */
export interface ForkServices {
  changes: Native['changes']
  folders: Native['folders']
  fork: ReturnType<typeof useNativeReviews>['fork']
  apply: ReturnType<typeof useNativeReviews>['apply']
  overview: Native['overview']
  openSession: (row: Opened) => Promise<void>
  close: () => void
}

interface ForkInputs {
  commandId: string
  snapshot: () => NativeSnapshot
  title: () => string
  /** Der Entwurf zu Beginn, `forkSeed`. */
  text: string
}

/**
 * „Von hier abzweigen“ in einer nativen Session (infrastructure/24): eine neue Session aus dem Entwurf
 * anlegen und ausgewählte Dateien auf den Stand vor dem Turn zurücksetzen. Was schon gelang (die
 * neue Session, jede zurückgesetzte Datei), bleibt bei einem zweiten Versuch stehen.
 * `failed`: die Session ließ sich nicht anlegen oder öffnen; `conflict`: eine Datei nicht
 * zurücksetzen oder die Änderungen nicht lesen.
 */
export function useNativeFork(inputs: ForkInputs, services: ForkServices) {
  const messages = useMessages()
  const t = computed(() => messages.value.nativeFork)
  const { sessionId, sequence } = inputs.snapshot()
  const query = { sessionId, commandId: inputs.commandId, scope: 'turn', since: true } as const
  const files = ref<ChangeFile[]>([])
  const selected = ref<string[]>([])
  const restored = ref<string[]>([])
  const branch = ref(true)
  const loading = ref(true)
  const { busy, run } = createBusy()
  const created = ref<NativeSnapshot['sessionId']>()
  const failure = ref<'failed' | 'conflict'>()
  const text = ref(inputs.text)
  const folders = ref<{ key: string; path: string }[]>([])
  const choice = ref('')
  const destination = computed(() => folders.value.find((item) => item.key === choice.value))
  const tooLong = computed(() => forkTooLong(text.value))
  const disabled = computed(() =>
    forkDisabled({
      busy: busy.value,
      stale: inputs.snapshot().sequence !== sequence,
      branch: branch.value,
      text: text.value,
      selected: selected.value.length
    })
  )
  const action = computed(() => forkAction(branch.value, selected.value.length, t.value))

  async function loadFolders(): Promise<void> {
    const result = await services.folders().catch(() => undefined)
    if (result && 'value' in result)
      folders.value = result.value.filter((item) => !item.busy).map(({ key, path }) => ({ key, path }))
  }
  async function loadChanges(): Promise<void> {
    try {
      const result = await services.changes(query)
      if ('value' in result) files.value = result.value.files.filter((item) => item.actions.includes('revert'))
      else failure.value = 'conflict'
    } catch {
      failure.value = 'conflict'
    } finally {
      loading.value = false
    }
  }
  /** Ordner und Änderungen des Turns, beim Einhängen. */
  function load(): Promise<unknown> {
    return Promise.all([loadFolders(), loadChanges()])
  }

  async function open(): Promise<void> {
    const list = await services.overview()
    const row = list.sessions.find((item) => item.id === created.value)
    if (!row) {
      failure.value = 'failed'
      return
    }
    await services.openSession(row)
    services.close()
  }
  async function create(): Promise<boolean> {
    const reply = await services.fork({
      sessionId,
      commandId: inputs.commandId,
      sequence,
      text: text.value,
      ...(destination.value ? { folder: { ...destination.value } } : {}),
      name: forkName(t.value.prefix, inputs.title())
    })
    if ('reason' in reply) return false
    created.value = reply.value.snapshot.sessionId
    return true
  }
  async function restore(): Promise<boolean> {
    for (const file of pendingRestores(files.value, selected.value, restored.value)) {
      const result = await services.apply({ ...query, entry: file.entry, version: file.version, action: 'revert' })
      if ('reason' in result) return false
      restored.value.push(file.version)
    }
    return true
  }
  async function steps(): Promise<void> {
    if (branch.value && !created.value && !(await create())) {
      failure.value = 'failed'
      return
    }
    if (!(await restore())) {
      failure.value = 'conflict'
      return
    }
    if (created.value) await open()
    else services.close()
  }
  async function apply(): Promise<void> {
    if (disabled.value) return
    await run(() =>
      steps().catch(() => {
        failure.value = selected.value.length ? 'conflict' : 'failed'
      })
    )
  }

  return {
    files,
    selected,
    restored,
    branch,
    loading,
    busy,
    created,
    failure,
    text,
    folders,
    choice,
    tooLong,
    disabled,
    action,
    load,
    open,
    apply
  }
}
