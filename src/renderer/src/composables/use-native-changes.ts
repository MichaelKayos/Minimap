import { computed, ref, shallowRef, onMounted, nextTick } from 'vue'
import type { NativeSnapshot } from '../../../shared/sessions/native-session'
import type {
  ChangeFile,
  ChangeRequest,
  ChangeQuery,
  NativeChangeSet,
  ChangeAction
} from '../../../shared/sessions/native-changes'
import { entryInside, pathPlatformFor } from '../../../shared/path-containment'
import { api } from '../app/api'
import { useNativeReviews } from '../stores/native-reviews'
import { useNativeChatStore } from '../stores/native-chat'
import { useEnvironmentStore } from '../stores/environment'
import {
  commentsCurrent,
  fileKey,
  formatComment,
  type ChangeScope,
  type ReviewComment,
  type LinePick
} from '../sessions/native-changes'
import { useOpenFile } from './use-open-file'
import { useMessages } from './use-i18n'

type Inputs = { snapshot: NativeSnapshot; disabled: boolean }
export function useNativeChanges(props: Inputs, close: (focus: boolean) => void) {
  const messages = useMessages()
  const t = computed(() => messages.value.nativeChanges)
  const reviews = useNativeReviews()
  const environment = useEnvironmentStore()
  const openFile = useOpenFile({ fromTerminal: true })
  const chat = useNativeChatStore()
  const query = shallowRef<ChangeQuery>({ sessionId: props.snapshot.sessionId, scope: 'session' })
  const result = shallowRef<NativeChangeSet>()
  const key = ref('')
  const busy = ref(false)
  const failed = ref(false)
  const error = ref<'unavailable' | 'failed' | 'outdated' | 'tooLong'>()
  const success = ref<ChangeAction>()
  const pending = shallowRef<ChangeRequest>()
  const files = computed(() => result.value?.files ?? [])
  const file = computed(() => files.value.find((item) => fileKey(item) === key.value) ?? files.value[0])
  const pick = ref<LinePick>()
  const comments = ref<ReviewComment[]>([])
  const discard = ref(false)
  const editing = computed(() => !!pending.value || !!pick.value || discard.value)
  const locked = computed(() => busy.value || editing.value)
  const fixed = computed(() => locked.value || !!comments.value.length)
  const canWrite = computed(() => !props.disabled && !failed.value && props.snapshot.phase !== 'active')
  const canDraft = computed(() => !props.disabled && !failed.value && props.snapshot.phase !== 'ended')
  const editorPath = computed(() => {
    const root = environment.environment?.path
    const cwd = result.value?.cwd
    if (!root || !cwd || !file.value || file.value.state === 'deleted') return
    const folder = entryInside(root, cwd, pathPlatformFor(api.host.id))
    if (folder !== undefined) return folder ? folder + '/' + file.value.entry : file.value.entry
  })
  function reviewKey(item: ChangeFile) {
    return JSON.stringify([query.value.sessionId, query.value.scope, query.value.commandId, fileKey(item)])
  }
  function marked(item: ChangeFile) {
    return reviews.checked.get(reviewKey(item)) === item.version
  }
  function toggleMark(item: ChangeFile) {
    if (marked(item)) reviews.checked.delete(reviewKey(item))
    else reviews.checked.set(reviewKey(item), item.version)
  }
  async function load() {
    try {
      const data = await api.native.changes(query.value)
      if ('value' in data) {
        result.value = data.value
        failed.value = false
        if (query.value.scope === 'turn' && !query.value.commandId) {
          const commandId = data.value.turns.at(-1)?.commandId
          if (commandId) query.value = { ...query.value, commandId }
        }
        return true
      }
    } catch {
      /* Der nächste Vergleich kann wieder gelingen. */
    }
    error.value = 'unavailable'
    failed.value = true
    return false
  }
  async function refresh(scope: ChangeScope = query.value.scope, commandId?: string) {
    if (locked.value) return
    if (scope !== query.value.scope || commandId) {
      if (comments.value.length) return
      query.value = { sessionId: props.snapshot.sessionId, scope, ...(commandId ? { commandId } : {}) }
      key.value = ''
      result.value = undefined
    }
    error.value = undefined
    success.value = undefined
    busy.value = true
    await load()
    busy.value = false
  }
  function request(action: ChangeAction, hunk?: number) {
    const target = file.value
    if (!target || fixed.value || !canWrite.value || !target.actions.includes(action)) return
    const { entry, version } = target
    pending.value = { ...query.value, entry, version, action, ...(hunk === undefined ? {} : { hunk }) }
  }
  async function apply() {
    const input = pending.value
    if (!input || busy.value || !canWrite.value) return
    busy.value = true
    pending.value = undefined
    error.value = undefined
    success.value = undefined
    try {
      const reply = await reviews.apply(input)
      if ('value' in reply) success.value = input.action
      else error.value = 'failed'
    } catch {
      error.value = 'failed'
    }
    await load()
    busy.value = false
  }
  function add(item: ReviewComment) {
    comments.value.push(item)
    error.value = undefined
    pick.value = undefined
  }
  async function append() {
    if (!canDraft.value || locked.value || !comments.value.length) return
    busy.value = true
    error.value = undefined
    const loaded = await load()
    busy.value = false
    if (!loaded || !canDraft.value) return
    if (!commentsCurrent(comments.value, files.value)) {
      error.value = 'outdated'
      return
    }
    const draft = chat.draftFor(query.value.sessionId)
    const words = t.value
    const text = [draft.text, words.intro, ...comments.value.map((comment) => formatComment(comment, words))]
      .filter(Boolean)
      .join('\n\n')
    if (text.length > 100000) {
      error.value = 'tooLong'
      return
    }
    draft.text = text
    close(true)
  }
  async function open() {
    const path = editorPath.value
    if (!path || fixed.value) return
    close(false)
    await nextTick()
    await openFile(path)
  }
  function leave() {
    if (busy.value) return
    if (pending.value) pending.value = undefined
    else if (discard.value) discard.value = false
    else if (comments.value.length || pick.value) discard.value = true
    else close(false)
  }
  onMounted(() => void refresh())
  return {
    query,
    result,
    files,
    file,
    key,
    busy,
    error,
    success,
    locked,
    fixed,
    failed,
    canDraft,
    canWrite,
    pending,
    pick,
    discard,
    comments,
    editorPath,
    actions: { refresh, apply, request, append, add, open, leave, marked, toggleMark }
  }
}
